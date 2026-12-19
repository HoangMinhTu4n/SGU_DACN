import { describe, it, expect } from "vitest";

import Call from "../src/models/Call.js";
import { api, bearer, makeFriends, makePrivateConversation, makeUser, connectSocket } from "./helpers.js";

describe("call", () => {
    it("gửi lại hộp gọi đến khi người gọi dùng lại phiên đang đổ chuông", async () => {
        const a = await makeUser("ringagain_a");
        const b = await makeUser("ringagain_b");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);
        const start = () => api().post("/api/calls/start").set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "video" });
        const first = await start().expect(201);
        const socket = await connectSocket(b);
        try {
            const incoming = new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error("Không nhận được call:incoming")), 3000);
                socket.once("call:incoming", (payload) => { clearTimeout(timer); resolve(payload); });
            });
            const [second, payload] = await Promise.all([start().expect(200), incoming]);
            expect(second.body.call._id).toBe(first.body.call._id);
            expect(payload._id).toBe(first.body.call._id);
            expect(payload.status).toBe("ringing");
        } finally {
            socket.disconnect();
        }
    });

    it("người nhận rời cuộc gọi riêng sẽ kết thúc và cho phép gọi lại", async () => {
        const a = await makeUser("leavea");
        const b = await makeUser("leaveb");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);
        const start = () => api().post("/api/calls/start").set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "video" });
        const first = await start().expect(201);
        const id = first.body.call._id;
        await api().post(`/api/calls/${id}/join`).set("Authorization", bearer(b)).expect(200);
        const left = await api().post(`/api/calls/${id}/leave`).set("Authorization", bearer(b)).expect(200);
        expect(left.body.call.status).toBe("ended");
        expect(left.body.call.participants.every((p) => p.status === "left")).toBe(true);
        const second = await start().expect(201);
        expect(second.body.call._id).not.toBe(id);
    });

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

    it("lịch sử call trả participants qua $lookup và giữ alias conversationId", async () => {
        const a = await makeUser("hista");
        const b = await makeUser("histb");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);

        await api()
            .post("/api/calls/start")
            .set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "audio" })
            .expect(201);

        const res = await api()
            .get(`/api/calls/conversation/${conversation._id.toString()}?limit=1`)
            .set("Authorization", bearer(a));

        expect(res.status).toBe(200);
        expect(res.body.calls).toHaveLength(1);
        expect(res.body.calls[0].participants.length).toBeGreaterThan(0);
        expect(res.body.calls[0].participants[0].userId.displayName).toBeDefined();
        expect(res.body.calls[0].ConversationId).toBe(conversation._id.toString());
        expect(res.body.calls[0]._id).toBeDefined();

        const doc = await Call.findOne({ ConversationId: conversation._id });
        expect(doc.conversationId.toString()).toBe(conversation._id.toString());
    });
});
