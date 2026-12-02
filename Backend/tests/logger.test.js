import { describe, it, expect, vi } from "vitest";

import { logger } from "../src/libs/logger.js";
import { requestContext } from "../src/libs/requestContext.js";

describe("logger", () => {
    it("output JSON structured + redact secret + gắn requestId", () => {
        const spy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
        try {
            requestContext.run({ requestId: "req-123" }, () => {
                logger.error("Lỗi test", {
                    password: "secret",
                    accessToken: "abc",
                    nested: { hashedPassword: "x", ok: 1 },
                });
            });

            expect(spy).toHaveBeenCalledTimes(1);
            const line = spy.mock.calls[0][0].toString();
            const record = JSON.parse(line);

            expect(record.level).toBe("error");
            expect(record.msg).toBe("Lỗi test");
            expect(record.requestId).toBe("req-123");
            expect(record.password).toBe("[REDACTED]");
            expect(record.accessToken).toBe("[REDACTED]");
            expect(record.nested.hashedPassword).toBe("[REDACTED]");
            expect(record.nested.ok).toBe(1);
            expect(line).not.toContain("secret");
        } finally {
            spy.mockRestore();
        }
    });
});
