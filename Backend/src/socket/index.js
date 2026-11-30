import { Server } from "socket.io";
import http from "http";
import express from "express";

import { socketAuthMiddleware } from "../middlewares/socketMiddleware.js";
import { getActiveConversationIdsForUser } from "../services/participantService.js";
import Participant from "../models/Participant.js";
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import { isObjectId } from "../utils/validate.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: process.env.CLIENT_URL,
        credentials: true,
    },
});

io.use(socketAuthMiddleware);

// userId -> Set<socketId>, hỗ trợ nhiều tab cùng 1 user.
const onlineUsers = new Map();

const addOnline = (userId, socketId) => {
    const id = userId.toString();
    if (!onlineUsers.has(id)) {
        onlineUsers.set(id, new Set());
    }
    onlineUsers.get(id).add(socketId);
};

const removeOnline = (userId, socketId) => {
    const id = userId.toString();
    const sockets = onlineUsers.get(id);
    if (!sockets) {
        return;
    }

    sockets.delete(socketId);
    if (sockets.size === 0) {
        onlineUsers.delete(id);
    }
};

const broadcastOnlineUsers = () => {
    io.emit("online-users", Array.from(onlineUsers.keys()));
};

// Frontend emit `call:join-room` rồi emit ngay `call:signal` / `call:media`.
// join-room là async nên phải tự xác thực lại thay vì chỉ đọc cache.
const ensureCallRoomAccess = async (socket, roomId) => {
    if (typeof roomId !== "string" || !roomId) {
        return false;
    }

    if (socket.data.authorizedRooms?.has(roomId)) {
        return true;
    }

    const call = await Call.findOne({
        roomId,
        status: { $in: ["initiated", "ringing", "ongoing"] },
    }).select("_id");

    if (!call) {
        return false;
    }

    const isParticipant = await CallParticipant.exists({
        callId: call._id,
        userId: socket.user._id,
        status: { $in: ["invited", "ringing", "joined"] },
    });

    if (isParticipant) {
        socket.data.authorizedRooms.add(roomId);
        // Join ngay để signal/media emit đầu tiên không bị rớt khi join-room còn pending.
        socket.join(roomId);
    }

    return Boolean(isParticipant);
};

const loadReachableUsers = async (conversationIds) => {
    if (conversationIds.length === 0) {
        return new Set();
    }

    const participants = await Participant.find({
        conversation: { $in: conversationIds },
        deletedAt: null,
    }).select("user");

    return new Set(participants.map((item) => item.user.toString()));
};

// Fallback cho cuộc gọi đầu tiên của conversation mới: user chưa kịp join room.
const hasSharedActiveCall = async (fromUserId, toUserId) => {
    const calls = await Call.find({
        status: { $in: ["ringing", "ongoing"] },
        createdAt: { $gte: new Date(Date.now() - 2 * 60 * 60 * 1000) },
    }).select("_id");

    if (calls.length === 0) {
        return false;
    }

    const callIds = calls.map((call) => call._id);
    const filter = {
        callId: { $in: callIds },
        status: { $in: ["invited", "ringing", "joined"] },
    };

    const [mine, theirs] = await Promise.all([
        CallParticipant.distinct("callId", { ...filter, userId: fromUserId }),
        CallParticipant.distinct("callId", { ...filter, userId: toUserId }),
    ]);

    return mine.some((callId) => theirs.some((id) => id.toString() === callId.toString()));
};

io.on("connection", (socket) => {
    const user = socket.user;
    const userId = user._id.toString();
    console.log(`${user.displayName} online với ${socket.id}`);

    socket.join(userId);
    addOnline(user._id, socket.id);
    broadcastOnlineUsers();

    // Khởi tạo state trước, đăng ký listener trước mọi await.
    // Nếu đăng ký sau await, event client emit ngay sau "connect" sẽ bị rớt.
    const authorizedRooms = new Set();
    socket.data.authorizedRooms = authorizedRooms;
    socket.data.reachableUsers = new Set();

    socket.on("join-conversation", async (conversationId) => {
        if (!isObjectId(conversationId)) {
            return;
        }

        try {
            const isMember = await Participant.exists({
                conversation: conversationId,
                user: user._id,
                deletedAt: null,
            });

            if (!isMember) {
                return;
            }

            const id = conversationId.toString();
            socket.join(id);
            authorizedRooms.add(id);

            const coUsers = await loadReachableUsers([conversationId]);
            coUsers.forEach((coUserId) => socket.data.reachableUsers.add(coUserId));
        } catch (error) {
            console.error("Lỗi join-conversation:", error);
        }
    });

    socket.on("leave-conversation", (conversationId) => {
        if (conversationId) {
            socket.leave(conversationId.toString());
        }
    });

    // roomId là randomUUID của Call; chỉ participant active của call đó được join.
    socket.on("call:join-room", async (roomId) => {
        try {
            if (await ensureCallRoomAccess(socket, roomId)) {
                socket.join(roomId);
            }
        } catch (error) {
            console.error("Lỗi call:join-room:", error);
        }
    });

    socket.on("call:leave-room", (roomId) => {
        if (roomId) {
            socket.leave(roomId);
        }
    });

    socket.on("call:signal", async ({ roomId, toUserId, data, type } = {}) => {
        const payload = { fromUserId: userId, type, data, roomId };

        if (toUserId) {
            const targetId = toUserId.toString();

            try {
                let allowed = socket.data.reachableUsers.has(targetId);
                if (!allowed) {
                    allowed = await hasSharedActiveCall(user._id, targetId);
                    if (allowed) {
                        socket.data.reachableUsers.add(targetId);
                    }
                }

                if (allowed) {
                    io.to(targetId).emit("call:signal", payload);
                }
            } catch (error) {
                console.error("Lỗi call:signal:", error);
            }
            return;
        }

        if (roomId) {
            try {
                if (await ensureCallRoomAccess(socket, roomId)) {
                    io.to(roomId).emit("call:signal", payload);
                }
            } catch (error) {
                console.error("Lỗi call:signal room:", error);
            }
        }
    });

    socket.on("call:media", async ({ roomId, micOn, cameraOn } = {}) => {
        try {
            if (!(await ensureCallRoomAccess(socket, roomId))) {
                return;
            }

            io.to(roomId).emit("call:media", { roomId, userId, micOn, cameraOn });
        } catch (error) {
            console.error("Lỗi call:media:", error);
        }
    });

    socket.on("disconnect", () => {
        removeOnline(user._id, socket.id);
        broadcastOnlineUsers();
        console.log(`socket disconnected: ${socket.id}`);
    });

    // Load state bất đồng bộ sau khi listener đã sẵn sàng.
    (async () => {
        try {
            const conversationIds = await getActiveConversationIdsForUser(user._id);
            conversationIds.forEach((id) => {
                const key = id.toString();
                authorizedRooms.add(key);
                socket.join(key);
            });

            socket.data.reachableUsers = await loadReachableUsers(conversationIds);
        } catch (error) {
            console.error("Lỗi khởi tạo socket state:", error);
        }
    })();
});

export { io, app, server };
