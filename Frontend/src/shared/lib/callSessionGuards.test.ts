import { describe, expect, it } from "vitest";
import { FORCE_LOGOUT_REASON, shouldSendCallSummary } from "@/shared/lib/callSessionGuards";

describe("shouldSendCallSummary", () => {
    it("bỏ qua summary sau force-logout (session đã revoked)", () => {
        expect(shouldSendCallSummary(FORCE_LOGOUT_REASON)).toBe(false);
    });

    it("vẫn gửi summary cho kết thúc bình thường", () => {
        expect(shouldSendCallSummary(undefined)).toBe(true);
        expect(shouldSendCallSummary("normal")).toBe(true);
    });
});
