import { describe, it, expect } from "vitest";

import { io } from "../src/socket/index.js";
import Conversation from "../src/models/Conversation.js";
import { bearer, connectSocket, makePrivateConversation, makeUser, wait } from "./helpers.js";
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
