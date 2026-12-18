import { describe, it, expect, vi } from "vitest";

import { emitNewMessage } from "../src/utils/messageHelper.js";
import { getCloudinary } from "../src/libs/runtime.js";
import { PassThrough } from "node:stream";
import Conversation from "../src/models/Conversation.js";
import Message from "../src/models/Message.js";
import ConversationMember from "../src/models/ConversationMember.js";
import { api, bearer, makeFriends, makePrivateConversation, makeUser } from "./helpers.js";

describe("message", () => {
    it("lưu tên tệp tiếng Việt, caption và metadata trong lịch sử", async () => {
        const a = await makeUser("filea");
        const b = await makeUser("fileb");
        await makeFriends(a, b);
        const spy = vi.spyOn(getCloudinary().uploader, "upload_stream").mockImplementation((_options, callback) => {
            const stream = new PassThrough();
            stream.resume();
            stream.on("finish", () => callback(null, { secure_url: "https://example.com/test.pdf", public_id: "test-pdf" }));
            return stream;
        });
        try {
            const sent = await api().post("/api/messages/private").set("Authorization", bearer(a))
                .field("receiverId", b._id.toString()).field("content", "Ghi chú")
                .attach("file", Buffer.from("%PDF-1.4"), { filename: "Báo cáo.pdf", contentType: "application/pdf" });
            expect(sent.status).toBe(201);
            expect(sent.body.message).toMatchObject({ fileName: "Báo cáo.pdf", fileSize: 8, content: "Ghi chú" });
            const history = await api().get(`/api/conversations/${sent.body.message.conversationId}/messages`).set("Authorization", bearer(b));
            expect(history.status).toBe(200);
            expect(history.body.messages[0]).toMatchObject({ fileName: "Báo cáo.pdf", fileSize: 8, content: "Ghi chú" });
        } finally { spy.mockRestore(); }
    });

    it("sự kiện tin cuộc gọi có đủ thành viên để mở lại chat và không lộ unread map", async () => {
        const a = await makeUser("payloada");
        const b = await makeUser("payloadb");
        const conversation = await makePrivateConversation(a, b);
        conversation.unreadCount.set(a._id.toString(), 7);
        conversation.unreadCount.set(b._id.toString(), 9);
        const emit = vi.fn();
        await emitNewMessage({ to: () => ({ emit }) }, conversation,
            { content: "Cuộc gọi video đã kết thúc" }, [b._id]);
        const payload = emit.mock.calls[0][1];
        expect(payload.conversation.type).toBe("private");
        expect(payload.conversation.participants).toHaveLength(2);
        expect(payload.conversation.participants.every((p) => p.user.displayName)).toBe(true);
        expect(payload.conversation.unreadCount).toBeUndefined();
        expect(Object.keys(payload.unreadCount)).toEqual([b._id.toString()]);
    });

    it("chặn IDOR: không gửi tin vào conversation của người khác", async () => {
        const a = await makeUser("attacker");
        const b = await makeUser("friend");
        const c = await makeUser("victim");
        await makeFriends(a, b); // đủ điều kiện qua checkFriendship

        const conversationOfBAndC = await makePrivateConversation(b, c);

        const res = await api()
            .post("/api/messages/private")
            .set("Authorization", bearer(a))
            .send({
                receiverId: b._id.toString(),
                conversationId: conversationOfBAndC._id.toString(),
                content: "hacked",
            });

        expect(res.status).toBe(403);
        expect(await Message.countDocuments({ conversationId: conversationOfBAndC._id })).toBe(0);
    });

    it("gửi tin 1-1 hợp lệ và chỉ trả unreadCount của chính user", async () => {
        const a = await makeUser("sender");
        const b = await makeUser("receiver");
        await makeFriends(a, b);

        const sent = await api()
            .post("/api/messages/private")
            .set("Authorization", bearer(a))
            .send({ receiverId: b._id.toString(), content: "hello" });

        expect(sent.status).toBe(201);

        const key = [a._id.toString(), b._id.toString()].sort().join(":");
        const conversation = await Conversation.findOne({ key });
        expect(conversation).toBeTruthy();
        expect(await Message.countDocuments({ conversationId: conversation._id })).toBe(1);

        const forB = await api().get("/api/conversations").set("Authorization", bearer(b));
        expect(forB.status).toBe(200);
        const convB = forB.body.conversations.find((c) => c._id === conversation._id.toString());
        expect(Object.keys(convB.unreadCount)).toEqual([b._id.toString()]);
        expect(convB.unreadCount[b._id.toString()]).toBe(1);

        const forA = await api().get("/api/conversations").set("Authorization", bearer(a));
        const convA = forA.body.conversations.find((c) => c._id === conversation._id.toString());
        expect(Object.keys(convA.unreadCount)).toEqual([a._id.toString()]);
        expect(convA.unreadCount[a._id.toString()]).toBe(0);
    });

    it("dual-write ConversationMember khi gửi tin", async () => {
        const a = await makeUser("dualwritea");
        const b = await makeUser("dualwriteb");
        await makeFriends(a, b);

        await api()
            .post("/api/messages/private")
            .set("Authorization", bearer(a))
            .send({ receiverId: b._id.toString(), content: "dual-write" })
            .expect(201);

        const rows = await ConversationMember.find({ user: { $in: [a._id, b._id] } }).lean();
        const mine = rows.find((row) => row.user.toString() === a._id.toString());
        const theirs = rows.find((row) => row.user.toString() === b._id.toString());

        expect(mine).toBeTruthy();
        expect(theirs).toBeTruthy();
        expect(mine.unreadCount).toBe(0);
        expect(theirs.unreadCount).toBe(1);
        expect(mine.lastReadAt).toBeTruthy();
    });

    it("không cho người ngoài nhóm gửi tin nhóm", async () => {
        const a = await makeUser("membera");
        const b = await makeUser("memberb");
        const outsider = await makeUser("outsider");
        const conversation = await makePrivateConversation(a, b);
        await Conversation.findByIdAndUpdate(conversation._id, { type: "group" });

        const res = await api()
            .post("/api/messages/group")
            .set("Authorization", bearer(outsider))
            .send({ conversationId: conversation._id.toString(), content: "intruder" });

        expect(res.status).toBe(403);
    });

    it("không cho thu hồi tin nhắn của người khác", async () => {
        const a = await makeUser("owner");
        const b = await makeUser("other");
        const conversation = await makePrivateConversation(a, b);
        const message = await Message.create({
            conversationId: conversation._id,
            senderId: a._id,
            content: "mine",
        });

        const res = await api()
            .patch(`/api/messages/${message._id}/recall`)
            .set("Authorization", bearer(b));

        expect(res.status).toBe(403);
        expect((await Message.findById(message._id)).isRecalled).toBe(false);
    });
});
