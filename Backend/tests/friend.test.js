import { describe, it, expect } from "vitest";

import FriendRequest from "../src/models/FriendRequest.js";
import { api, bearer, makeUser } from "./helpers.js";

describe("friend", () => {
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
