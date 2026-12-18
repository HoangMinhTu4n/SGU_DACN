import { describe, it, expect, vi } from "vitest";

import { api, makeUser, TEST_PASSWORD } from "./helpers.js";

describe("auth", () => {
    it("không ghi password vào log khi đăng ký", async () => {
        const spy = vi.spyOn(console, "log").mockImplementation(() => {});

        try {
            const res = await api().post("/api/auth/sign-up").send({
                username: "newuser",
                password: "secret123",
                email: "newuser@test.dev",
                firstName: "New",
                lastName: "User",
            });

            expect(res.status).toBe(201);
            expect(JSON.stringify(spy.mock.calls)).not.toContain("secret123");
        } finally {
            spy.mockRestore();
        }
    });

    it("trả đúng các trường đăng ký bị trùng, kể cả khi thuộc hai tài khoản", async () => {
        await makeUser("duplicate_name");
        const emailOwner = await makeUser("email_owner");
        const payload = {
            username: " DUPLICATE_NAME ", email: "new-account@test.dev",
            password: TEST_PASSWORD, firstName: "Linh", lastName: "Nguyễn",
        };
        const onlyUsername = await api().post("/api/auth/sign-up").send(payload);
        expect(onlyUsername.status).toBe(409);
        expect(onlyUsername.body.details.fields).toEqual(["username"]);
        const onlyEmail = await api().post("/api/auth/sign-up").send({ ...payload, username: "new_account", email: emailOwner.email });
        expect(onlyEmail.status).toBe(409);
        expect(onlyEmail.body.details.fields).toEqual(["email"]);
        const both = await api().post("/api/auth/sign-up").send({ ...payload, email: emailOwner.email });
        expect(both.status).toBe(409);
        expect(both.body).toMatchObject({ code: "SIGNUP_CONFLICT", details: { fields: ["username", "email"] } });
    });

    it("không để enumerate user qua sign-in", async () => {
        await makeUser("victim");

        const missing = await api().post("/api/auth/sign-in")
            .send({ username: "notexist", password: "wrongpass" });
        const wrongPassword = await api().post("/api/auth/sign-in")
            .send({ username: "victim", password: "wrongpass" });

        expect(missing.status).toBe(401);
        expect(wrongPassword.status).toBe(401);
        expect(missing.body.message).toBe(wrongPassword.body.message);
    });

    it("từ chối đăng nhập với user bị ban", async () => {
        await makeUser("banneduser", { status: "banned" });

        const res = await api().post("/api/auth/sign-in")
            .send({ username: "banneduser", password: TEST_PASSWORD });

        expect(res.status).toBe(401);
    });

    it("rate limit sau 10 lần thử đăng nhập", async () => {
        for (let i = 0; i < 10; i += 1) {
            await api().post("/api/auth/sign-in")
                .send({ username: "nope", password: "wrong" });
        }

        const blocked = await api().post("/api/auth/sign-in")
            .send({ username: "nope", password: "wrong" });

        expect(blocked.status).toBe(429);
    });
});
