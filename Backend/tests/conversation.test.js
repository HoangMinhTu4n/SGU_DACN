import { describe, it, expect } from "vitest";

import { io } from "../src/socket/index.js";
import Conversation from "../src/models/Conversation.js";
import Participant from "../src/models/Participant.js";
import ConversationMember from "../src/models/ConversationMember.js";
import { bearer, connectSocket, makeFriends, makePrivateConversation, makeUser, wait } from "./helpers.js";
import { api } from "./helpers.js";

describe("conversation", () => {
    it("chặn markAsSeen từ user không thuộc conversation", async () => {
        const a = await makeUser("seena");
        const b = await makeUser("seenb");
        const outsider = await makeUser("seenoutsider");
        const conversation = await makePrivateConversation(a, b);

        const res = await api()
            .patch(`/api/conversations/${conversation._id}/seen`)
            .set("Authorization", bearer(outsider));

        expect(res.status).toBe(403);
        const fresh = await Conversation.findById(conversation._id);
        expect(fresh.seenby).toHaveLength(0);
        expect(fresh.unreadCount.get(outsider._id.toString()) ?? 0).toBe(0);
    });

    it("markAsSeen reset unreadCount về 0", async () => {
        const a = await makeUser("seenx");
        const b = await makeUser("seeny");
        const conversation = await makePrivateConversation(a, b);

        await Conversation.updateOne(
            { _id: conversation._id },
            { $set: { lastMessage: { _id: conversation._id, senderId: a._id, content: "hi", createdAt: new Date() } } },
        );
        await ConversationMember.create({
            conversation: conversation._id,
            user: b._id,
            unreadCount: 3,
        });

        const res = await api()
            .patch(`/api/conversations/${conversation._id}/seen`)
            .set("Authorization", bearer(b));

        expect(res.status).toBe(200);
        const member = await ConversationMember.findOne({ conversation: conversation._id, user: b._id });
        expect(member.unreadCount).toBe(0);
        expect(member.lastReadAt).toBeTruthy();
    });

    it("không cho thêm thành viên lạ vào nhóm qua checkFriendship bypass", async () => {
        const admin = await makeUser("gadmin");
        const member = await makeUser("gmember");
        const stranger = await makeUser("gstranger");

        const conversation = await Conversation.create({
            type: "group",
            group: { name: "G", createdBy: admin._id },
            lastMessageAt: new Date(),
        });
        await Participant.insertMany([
            { user: admin._id, conversation: conversation._id, role: "admin" },
            { user: member._id, conversation: conversation._id },
        ]);

        const res = await api()
            .patch(`/api/conversations/${conversation._id}/members`)
            .set("Authorization", bearer(member))
            .send({ conversationId: conversation._id.toString(), memberIds: [stranger._id.toString()] });

        expect(res.status).toBe(403);
        expect(await Participant.findOne({ conversation: conversation._id, user: stranger._id })).toBeNull();
    });

    it("thêm được bạn bè vào nhóm (Block đã import, không 500)", async () => {
        const admin = await makeUser("gaddadmin");
        const member = await makeUser("gaddmember");
        const friend = await makeUser("gaddfriend");
        await makeFriends(member, friend);

        const conversation = await Conversation.create({
            type: "group",
            group: { name: "G2", createdBy: admin._id },
            lastMessageAt: new Date(),
        });
        await Participant.insertMany([
            { user: admin._id, conversation: conversation._id, role: "admin" },
            { user: member._id, conversation: conversation._id },
        ]);

        const res = await api()
            .patch(`/api/conversations/${conversation._id}/members`)
            .set("Authorization", bearer(member))
            .send({ conversationId: conversation._id.toString(), memberIds: [friend._id.toString()] });

        expect(res.status).toBe(200);
        expect(await Participant.findOne({ conversation: conversation._id, user: friend._id })).not.toBeNull();
    });

    it("chặn socket join-conversation vào room của người khác", async () => {
        const a = await makeUser("socka");
        const b = await makeUser("sockb");
        const outsider = await makeUser("sockoutsider");
        const conversation = await makePrivateConversation(a, b);

        const outsiderSocket = await connectSocket(outsider);
        const memberSocket = await connectSocket(b);

        try {
            outsiderSocket.emit("join-conversation", conversation._id.toString());
            memberSocket.emit("join-conversation", conversation._id.toString());
            await wait(400);

            const room = io.sockets.adapter.rooms.get(conversation._id.toString());
            expect(room?.has(outsiderSocket.id) ?? false).toBe(false);
            expect(room?.has(memberSocket.id) ?? false).toBe(true);
        } finally {
            outsiderSocket.disconnect();
            memberSocket.disconnect();
        }
    });
});
