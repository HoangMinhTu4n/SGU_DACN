import { Server } from "socket.io";
import http from "http";
import express from "express";

import { socketAuthMiddleware } from "../middlewares/socketMiddleware.js";
import { getActiveConversationIdsForUser } from "../services/participantService.js";
import Participant from "../models/Participant.js";
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import { isObjectId } from "../utils/validate.js";
import { config } from "../config/index.js";
import { logger } from "../libs/logger.js";
import { setupSocketRedisAdapter } from "../libs/socketAdapter.js";
import { setIo } from "../libs/runtime.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: config.clientOrigins,
        credentials: true,
    },
});

// DI: controller lấy io qua runtime thay vì import trực tiếp module socket.
setIo(io);

io.use(socketAuthMiddleware);

// Scale ngang: đồng bộ room + broadcast qua Redis khi có REDIS_URL.
setupSocketRedisAdapter(io);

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

const broadcastOnlineUsers = async () => {
    let ids;
    try {
        // fetchSockets cluster-wide khi có Redis adapter; fallback local map.
        const sockets = await io.fetchSockets();
        ids = [...new Set(sockets.map((socket) => socket.data?.userId).filter(Boolean))];
        if (ids.length === 0) {
            ids = Array.from(onlineUsers.keys());
        }
    } catch {
        ids = Array.from(onlineUsers.keys());
    }
    io.emit("online-users", ids);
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

// Merge thay vì gán: async init không được xóa các grant đã cấp bởi event handler.
const mergeReachableUsers = (socket, users) => {
    users.forEach((id) => socket.data.reachableUsers.add(id));
};

// Khi rời room, tính lại từ các conversation room còn lại. Generation counter
// tránh kết quả cũ ghi đè grant mới phát sinh trong lúc query còn pending.
const recomputeReachableUsers = async (socket, authorizedRooms) => {
    const generation = (socket.data.reachableGeneration || 0) + 1;
    socket.data.reachableGeneration = generation;

    const conversationIds = [...authorizedRooms].filter((id) => isObjectId(id));
    const users = await loadReachableUsers(conversationIds);
    if (socket.data.reachableGeneration !== generation) {
        return;
    }
    socket.data.reachableUsers = users;
};

const isValidSignal = ({ roomId, toUserId, data, type } = {}) => {
    if (typeof type !== "string" || type.length > 64 || !config.call.allowedSignalTypes.includes(type)) {
        return false;
    }
    if (roomId !== undefined && (typeof roomId !== "string" || roomId.length > 200)) {
        return false;
    }
    if (toUserId !== undefined && !isObjectId(toUserId)) {
        return false;
    }
    if (data !== undefined) {
        let length = 0;
        try {
            length = JSON.stringify(data)?.length ?? 0;
        } catch {
            return false;
        }
        if (length > config.call.maxSignalDataLength) {
            return false;
        }
    }

    return Boolean(roomId || toUserId);
};

// Fallback cho cuộc gọi đầu tiên của conversation mới: user chưa kịp join room.
const hasSharedActiveCall = async (fromUserId, toUserId) => {
    const calls = await Call.find({
        status: { $in: ["ringing", "ongoing"] },
        createdAt: { $gte: new Date(Date.now() - config.call.sharedCallWindowMs) },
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
    logger.debug(`${user.displayName} online với ${socket.id}`);

    socket.join(userId);
    socket.data.userId = userId;
    addOnline(user._id, socket.id);
    broadcastOnlineUsers();

    // Khởi tạo state trước, đăng ký listener trước mọi await.
    // Nếu đăng ký sau await, event client emit ngay sau "connect" sẽ bị rớt.
    const authorizedRooms = new Set();
    socket.data.authorizedRooms = authorizedRooms;
    socket.data.reachableUsers = new Set();
    socket.data.reachableGeneration = 0;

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
            mergeReachableUsers(socket, coUsers);
        } catch (error) {
            logger.error("Lỗi join-conversation:", error);
        }
    });

    socket.on("leave-conversation", async (conversationId) => {
        if (!isObjectId(conversationId)) {
            return;
        }

        const id = conversationId.toString();
        socket.leave(id);
        authorizedRooms.delete(id);

        try {
            await recomputeReachableUsers(socket, authorizedRooms);
        } catch (error) {
            logger.error("Lỗi leave-conversation:", error);
        }
    });

    // roomId là randomUUID của Call; chỉ participant active của call đó được join.
    socket.on("call:join-room", async (roomId) => {
        try {
            if (await ensureCallRoomAccess(socket, roomId)) {
                socket.join(roomId);
            }
        } catch (error) {
            logger.error("Lỗi call:join-room:", error);
        }
    });

    // Rời room call cũng phải thu hồi grant fallback từ hasSharedActiveCall,
    // nếu không toUserId vẫn signal được sau khi call đã kết thúc.
    socket.on("call:leave-room", async (roomId) => {
        if (typeof roomId !== "string" || !roomId) {
            return;
        }
        socket.leave(roomId);
        authorizedRooms.delete(roomId);

        try {
            await recomputeReachableUsers(socket, authorizedRooms);
        } catch (error) {
            logger.error("Lỗi call:leave-room:", error);
        }
    });

    // Backend phát khi call kết thúc (REST, logout hoặc timeout job) để mọi socket
    // trong room xóa cache quyền, không cần đợi reconnect.
    socket.on("call:room-closed", async ({ roomId } = {}) => {
        if (typeof roomId !== "string" || !roomId) {
            return;
        }
        socket.leave(roomId);
        authorizedRooms.delete(roomId);

        try {
            await recomputeReachableUsers(socket, authorizedRooms);
        } catch (error) {
            logger.error("Lỗi call:room-closed:", error);
        }
    });

    socket.on("call:signal", async ({ roomId, toUserId, data, type } = {}) => {
        if (!isValidSignal({ roomId, toUserId, data, type })) {
            return;
        }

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
                logger.error("Lỗi call:signal:", error);
            }
            return;
        }

        if (roomId) {
            try {
                if (await ensureCallRoomAccess(socket, roomId)) {
                    io.to(roomId).emit("call:signal", payload);
                }
            } catch (error) {
                logger.error("Lỗi call:signal room:", error);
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
            logger.error("Lỗi call:media:", error);
        }
    });

    socket.on("disconnect", () => {
        removeOnline(user._id, socket.id);
        broadcastOnlineUsers();
        logger.debug(`socket disconnected: ${socket.id}`);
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

            // Merge thay vì gán: client có thể đã emit signal/grant trước khi
            // query này xong (đúng thứ tự frontend emit ngay sau connect).
            mergeReachableUsers(socket, await loadReachableUsers(conversationIds));
        } catch (error) {
            logger.error("Lỗi khởi tạo socket state:", error);
        }
    })();
});

// Backend kết thúc call: thu hồi quyền ngay trên các socket LOCAL của room.
// Socket ở instance khác (Redis adapter) không sửa được từ đây — chúng nhận
// event `call:room-closed` và tự recompute khi client emit lại, hoặc reconnect.
export const clearCallRoomAccess = async (roomId) => {
    const sockets = await io.in(roomId).fetchSockets();
    await Promise.all(sockets.map(async (remote) => {
        const local = io.sockets.sockets.get(remote.id);
        if (!local?.data?.authorizedRooms) return;

        local.leave(roomId);
        local.data.authorizedRooms.delete(roomId);
        try {
            await recomputeReachableUsers(local, local.data.authorizedRooms);
        } catch (error) {
            logger.error("Lỗi clearCallRoomAccess:", error);
        }
    }));
};

export { io, app, server };
