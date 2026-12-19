import { describe, it, expect } from "vitest";

import FriendRequest from "../src/models/FriendRequest.js";
import { api, bearer, makeUser } from "./helpers.js";

describe("friend", () => {
    it("trả danh sách friends rỗng cho tài khoản mới", async () => {
        const user = await makeUser("new_without_friends");
        const result = await api().get("/api/friends").set("Authorization", bearer(user)).expect(200);
        expect(result.body.friends).toEqual([]);
    });
    it("tìm theo tên hoặc @tên đăng nhập và bỏ qua chính mình, người đã chặn hoặc bị chặn", async () => {
        const searcher = await makeUser("tra_my", { displayName: "Trà My" });
        const match = await makeUser("ngoc_mai", { displayName: "Mai Trà" });
        const blocked = await makeUser("tra_chan", { displayName: "Trà đã chặn" });
        const blocker = await makeUser("tra_an", { displayName: "Trà đã ẩn" });
        await api().post(`/api/friends/${blocked._id}/block`).set("Authorization", bearer(searcher)).expect(200);
        await api().post(`/api/friends/${searcher._id}/block`).set("Authorization", bearer(blocker)).expect(200);
        const search = (query) => api().get("/api/users/search").query(query).set("Authorization", bearer(searcher));
        const byName = await search({ q: "Trà" }).expect(200);
        expect(byName.body.users.map(({ _id }) => _id)).toEqual([String(match._id)]);
        expect(byName.body.users[0]).not.toHaveProperty("email");
        const byUsername = await search({ q: "@ngoc" }).expect(200);
        expect(byUsername.body.users.map(({ _id }) => _id)).toEqual([String(match._id)]);
        const legacy = await search({ username: "ngoc" }).expect(200);
        expect(legacy.body.user.username).toBe("ngoc_mai");
    });
    it("không cho gửi lời mời kết bạn cho chính mình", async () => {
        const user = await makeUser("selfreq");

        const res = await api()
            .post("/api/friends/requests")
            .set("Authorization", bearer(user))
            .send({ to: user._id.toString() });

        expect(res.status).toBe(400);
        expect(await FriendRequest.countDocuments()).toBe(0);
    });

    it("không cho gửi lời mời với ID không hợp lệ", async () => {
        const user = await makeUser("badid");

        const res = await api()
            .post("/api/friends/requests")
            .set("Authorization", bearer(user))
            .send({ to: "not-an-object-id" });

        expect(res.status).toBe(400);
    });
});
