import { describe, it, expect } from "vitest";

import Call from "../src/models/Call.js";
import { api, bearer, makeFriends, makePrivateConversation, makeUser } from "./helpers.js";

describe("call", () => {
    it("không cho reject để kết thúc cuộc gọi đã ongoing", async () => {
        const a = await makeUser("caller");
        const b = await makeUser("callee");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);

        const started = await api()
            .post("/api/calls/start")
            .set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "audio" });

        expect(started.status).toBe(201);
        const callId = started.body.call._id;

        const joined = await api()
            .post(`/api/calls/${callId}/join`)
            .set("Authorization", bearer(b));
        expect(joined.status).toBe(200);
        expect(joined.body.call.status).toBe("ongoing");

        const rejected = await api()
            .post(`/api/calls/${callId}/reject`)
            .set("Authorization", bearer(b));
        expect(rejected.status).toBe(400);

        const ended = await api()
            .post(`/api/calls/${callId}/end`)
            .set("Authorization", bearer(a));
        expect(ended.status).toBe(200);
        expect((await Call.findById(callId)).status).toBe("ended");
    });

    it("không cho user ngoài cuộc hội thoại join call", async () => {
        const a = await makeUser("calla");
        const b = await makeUser("callb");
        const outsider = await makeUser("calloutsider");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);

        const started = await api()
            .post("/api/calls/start")
            .set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "video" });
        const callId = started.body.call._id;

        const res = await api()
            .post(`/api/calls/${callId}/join`)
            .set("Authorization", bearer(outsider));

        expect(res.status).toBe(403);
    });
});
