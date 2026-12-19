import { describe, it, expect } from "vitest";
import mongoose from "mongoose";

import { api } from "./helpers.js";

describe("health", () => {
    it("trả 200 khi MongoDB sẵn sàng", async () => {
        const res = await api().get("/health");
        expect(res.status).toBe(200);
        expect(res.body.mongo).toBe(true);
    });

    it("trả 503 khi MongoDB không sẵn sàng", async () => {
        const original = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");
        Object.defineProperty(mongoose.connection, "readyState", { configurable: true, get: () => 0 });

        try {
            const res = await api().get("/health");
            expect(res.status).toBe(503);
            expect(res.body.mongo).toBe(false);
        } finally {
            if (original) {
                Object.defineProperty(mongoose.connection, "readyState", original);
            } else {
                delete mongoose.connection.readyState;
            }
        }
    });
});
