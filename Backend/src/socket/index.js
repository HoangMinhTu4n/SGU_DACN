import {Server} from "socket.io";
import http from "http";
import express from "express";
import { socketAuthMiddleware } from "../middlewares/socketMiddleware.js";
import { getUserConversationsForSocketIO } from "../controllers/ConversationController.js";

const app = express();

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: process.env.CLIENT_URL,
        credentials: true,
    },
});

io.use(socketAuthMiddleware);

const onlineUsers = new Map();// {userId: socketId}

io.on("connection", async (socket) => {
    const user = socket.user;
    console.log(`${user.displayName} online với ${socket.id}`);

    onlineUsers.set(user._id, socket.id);

    io.emit("online-users", Array.from(onlineUsers.keys()));

    const conversationIds = await getUserConversationsForSocketIO(user._id);
    conversationIds.forEach((id) => {
        socket.join(id);
    });

    socket.on("join-conversation", (conversationId) => {
        socket.join(conversationId);
    });

    socket.on("leave-conversation", (conversationId) => {
        if (conversationId) {
            socket.leave(conversationId);
        }
    });

    socket.on("call:join-room", (roomId) => {
        if (roomId) {
            socket.join(roomId);
        }
    });

    socket.on("call:leave-room", (roomId) => {
        if (roomId) {
            socket.leave(roomId);
        }
    });

    socket.on("call:signal", ({ roomId, toUserId, data, type }) => {
        const payload = {
            fromUserId: user._id,
            type,
            data,
            roomId,
        };

        if (toUserId) {
            io.to(toUserId.toString()).emit("call:signal", payload);
            return;
        }

        if (roomId) {
            io.to(roomId).emit("call:signal", payload);
        }
    });

    socket.on("call:media", ({ roomId, micOn, cameraOn }) => {
        if (!roomId) {
            return;
        }

        io.to(roomId).emit("call:media", {
            roomId,
            userId: user._id,
            micOn,
            cameraOn,
        });
    });

    socket.join(user._id.toString());

    socket.on("disconnect", () => {
        onlineUsers.delete(user._id);
        io.emit("online-users", Array.from(onlineUsers.keys()));
        console.log(`socket disconnected: ${socket.id}`);
    });
});

export { io, app, server };