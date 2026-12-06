import { describe, it, expect } from "vitest";

import Call from "../src/models/Call.js";
import CallParticipant from "../src/models/CallParticipant.js";
import Friend from "../src/models/Friend.js";
import FriendRequest from "../src/models/FriendRequest.js";
import Participant from "../src/models/Participant.js";
import Session from "../src/models/Session.js";
import { hashToken } from "../src/utils/hash.js";
import {
    api,
    bearer,
    connectSocket,
    makeFriends,
    makePrivateConversation,
    makeUser,
    wait,
    TEST_PASSWORD,
} from "./helpers.js";

const cookieToken = (response) => {
    const raw = (response.headers["set-cookie"] || [])
        .find((item) => item.startsWith("refreshToken=")) || "";
    return raw.split(";")[0].replace("refreshToken=", "");
};

describe("regression bổ sung", () => {
    it("chặn refresh từ origin lạ", async () => {
        const res = await api()
            .post("/api/auth/refresh")
            .set("Origin", "https://evil.example")
            .set("Cookie", "refreshToken=abc");

        expect(res.status).toBe(403);
    });

    it("refresh token được rotate trong DB", async () => {
        const user = await makeUser("rotator");
        const signed = await api().post("/api/auth/sign-in")
            .send({ username: "rotator", password: TEST_PASSWORD });
        expect(signed.status).toBe(200);

        const oldToken = cookieToken(signed);
        const refreshed = await api()
            .post("/api/auth/refresh")
            .set("Cookie", `refreshToken=${oldToken}`);

        expect(refreshed.status).toBe(200);
        const newToken = cookieToken(refreshed);
        expect(newToken).not.toBe(oldToken);

        const session = await Session.findOne({ userId: user._id });
        expect(session.refreshToken).toBe(hashToken(newToken));
        expect(session.previousRefreshToken).toBe(hashToken(oldToken));
    });

    it("giới hạn 10 sessionhoạt động/user", async () => {
        const user = await makeUser("capuser");
        await Session.insertMany(Array.from({ length: 12 }, (_, index) => ({
            userId: user._id,
            refreshToken: `old-token-${index}`,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        })));

        const res = await api().post("/api/auth/sign-in")
            .send({ username: "capuser", password: TEST_PASSWORD });

        expect(res.status).toBe(200);
        expect(await Session.countDocuments({ userId: user._id })).toBe(10);
    });

    it("block xóa friendship và chặn gửi lời mời", async () => {
        const a = await makeUser("blocka");
        const b = await makeUser("blockb");
        await makeFriends(a, b);

        const blocked = await api()
            .post(`/api/friends/${b._id}/block`)
            .set("Authorization", bearer(a));
        expect(blocked.status).toBe(200);
        expect(await Friend.countDocuments()).toBe(0);

        const request = await api()
            .post("/api/friends/requests")
            .set("Authorization", bearer(a))
            .send({ to: b._id.toString() });
        expect(request.status).toBe(403);
    });

    it("accept trả requestAcceptedBy cho client", async () => {
        const a = await makeUser("accepta");
        const b = await makeUser("acceptb");
        const request = await FriendRequest.create({ from: a._id, to: b._id });

        const res = await api()
            .post(`/api/friends/requests/${request._id}/accept`)
            .set("Authorization", bearer(b));

        expect(res.status).toBe(200);
        expect(res.body.requestAcceptedBy._id).toBe(a._id.toString());
    });

    it("call:signal đi được ngay sau call:join-room (không rớt do async auth)", async () => {
        const a = await makeUser("signalera");
        const b = await makeUser("signalerb");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);

        const started = await api()
            .post("/api/calls/start")
            .set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "audio" });
        expect(started.status).toBe(201);
        const roomId = started.body.call.roomId;

        const caller = await connectSocket(a);
        const callee = await connectSocket(b);
        const received = [];
        callee.on("call:signal", (payload) => received.push(payload));

        try {
            // Đúng thứ tự frontend emit: join-room rồi signal ngay lập tức.
            caller.emit("call:join-room", roomId);
            caller.emit("call:signal", { roomId, type: "ready" });
            callee.emit("call:join-room", roomId);
            callee.emit("call:signal", { roomId, type: "ready" });

            await wait(600);
            expect(received.some((item) => item.type === "ready")).toBe(true);
        } finally {
            caller.disconnect();
            callee.disconnect();
        }
    });

    it("call:signal với type không hợp lệ bị bỏ qua", async () => {
        const a = await makeUser("sigtypea");
        const b = await makeUser("sigtypeb");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);

        const started = await api()
            .post("/api/calls/start")
            .set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "audio" });
        const roomId = started.body.call.roomId;

        const caller = await connectSocket(a);
        const callee = await connectSocket(b);
        const received = [];
        callee.on("call:signal", (payload) => received.push(payload));

        try {
            caller.emit("call:join-room", roomId);
            callee.emit("call:join-room", roomId);
            await wait(300);

            caller.emit("call:signal", { roomId, type: "bogus-type", data: {} });
            caller.emit("call:signal", { roomId, type: "offer", data: { sdp: "x" } });

            await wait(400);
            expect(received.some((item) => item.type === "bogus-type")).toBe(false);
            expect(received.some((item) => item.type === "offer")).toBe(true);
        } finally {
            caller.disconnect();
            callee.disconnect();
        }
    });

    it("call:room-closed thu hồi grant fallback: không signal được sau khi call kết thúc", async () => {
        const a = await makeUser("stalegranta");
        const b = await makeUser("stalegrantb");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);
        // B rời conversation: hai user chỉ còn chia sẻ active call, không còn
        // conversation room chung. Grant duy nhất đến từ fallback hasSharedActiveCall.
        await Participant.deleteOne({ conversation: conversation._id, user: b._id });

        const roomId = `stale-room-${a._id.toString()}`;
        const call = await Call.create({
            callBy: a._id,
            ConversationId: conversation._id,
            type: "audio",
            status: "ringing",
            roomId,
        });
        await CallParticipant.insertMany([
            { callId: call._id, userId: a._id, status: "joined", joinedAt: new Date() },
            { callId: call._id, userId: b._id, status: "invited" },
        ]);

        const caller = await connectSocket(a);
        const callee = await connectSocket(b);
        const received = [];
        callee.on("call:signal", (payload) => received.push(payload));

        try {
            // Vào room rồi rời đi như frontend cleanup sau khi call kết thúc.
            caller.emit("call:join-room", roomId);
            await wait(500);

            // Lần đầu: chưa có grant từ conversation, fallback active-call cấp quyền.
            caller.emit("call:signal", {
                toUserId: b._id.toString(),
                type: "offer",
                data: { sdp: "before-close" },
            });
            await wait(500);
            expect(received.filter((item) => item.type === "offer")).toHaveLength(1);

            // Kết thúc call rồi rời room: server recompute reachableUsers.
            const ended = await api()
                .post(`/api/calls/${call._id}/end`)
                .set("Authorization", bearer(a));
            expect(ended.status).toBe(200);
            caller.emit("call:leave-room", roomId);
            await wait(600);

            received.length = 0;
            caller.emit("call:signal", {
                toUserId: b._id.toString(),
                type: "answer",
                data: { sdp: "after-close" },
            });
            await wait(600);
            // Grant cũ đã bị thu hồi và call không còn active nên fallback cũng từ chối.
            expect(received).toHaveLength(0);
        } finally {
            caller.disconnect();
            callee.disconnect();
        }
    });

    it("call:incoming chỉ gửi cho người nhận, không gửi lại cho người gọi", async () => {
        const a = await makeUser("incominga");
        const b = await makeUser("incomingb");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);

        const callerSocket = await connectSocket(a);
        const calleeSocket = await connectSocket(b);
        const callerEvents = [];
        const calleeEvents = [];
        callerSocket.on("call:incoming", (payload) => callerEvents.push(payload));
        calleeSocket.on("call:incoming", (payload) => calleeEvents.push(payload));

        try {
            const started = await api()
                .post("/api/calls/start")
                .set("Authorization", bearer(a))
                .send({ conversationId: conversation._id.toString(), type: "audio" });

            expect(started.status).toBe(201);
            await wait(500);

            expect(callerEvents).toHaveLength(0);
            expect(calleeEvents).toHaveLength(1);
        } finally {
            callerSocket.disconnect();
            calleeSocket.disconnect();
        }
    });

    it("sign-out báo call:ended cho peer trước khi disconnect socket", async () => {
        const a = await makeUser("logoutcalla");
        const b = await makeUser("logoutcallb");
        await makeFriends(a, b);
        const conversation = await makePrivateConversation(a, b);

        const signed = await api().post("/api/auth/sign-in")
            .send({ username: "logoutcalla", password: TEST_PASSWORD });
        expect(signed.status).toBe(200);
        const cookie = cookieToken(signed);

        const started = await api()
            .post("/api/calls/start")
            .set("Authorization", bearer(a))
            .send({ conversationId: conversation._id.toString(), type: "audio" });
        expect(started.status).toBe(201);

        const callerSocket = await connectSocket(a);
        const calleeSocket = await connectSocket(b);
        const ended = [];
        calleeSocket.on("call:ended", (payload) => ended.push(payload));

        try {
            const res = await api().post("/api/auth/sign-out")
                .set("Cookie", `refreshToken=${cookie}`);
            expect(res.status).toBe(204);

            await wait(500);
            expect(ended.some((item) => item.reason === "force-logout")).toBe(true);
        } finally {
            callerSocket.disconnect();
            calleeSocket.disconnect();
        }
    });
});
