import request from "supertest";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { io as createClient } from "socket.io-client";

import { app, server } from "../src/socket/index.js";
import User from "../src/models/User.js";
import Friend from "../src/models/Friend.js";
import Conversation from "../src/models/Conversation.js";
import Participant from "../src/models/Participant.js";
import { hashPassword } from "../src/utils/hash.js";

export const api = () => request(app);

// Mật khẩu test random, không phải secret thật; tránh GitGuardian flag.
export const TEST_PASSWORD = crypto.randomBytes(16).toString("hex");

export const makeUser = async (username, extra = {}) => User.create({
    username,
    email: `${username}@test.dev`,
    displayName: username,
    hashedPassword: await hashPassword(TEST_PASSWORD),
    ...extra,
});

export const tokenFor = (user) => jwt.sign(
    { userId: user._id.toString() },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: "15m" },
);

export const bearer = (user) => `Bearer ${tokenFor(user)}`;

export const makeFriends = async (a, b) => {
    const [userA, userB] = [a._id.toString(), b._id.toString()].sort();
    await Friend.create({ userA, userB });
};

export const makePrivateConversation = async (a, b) => {
    const key = [a._id.toString(), b._id.toString()].sort().join(":");
    const conversation = await Conversation.create({ type: "private", key, lastMessageAt: new Date() });

    await Participant.insertMany([
        { user: a._id, conversation: conversation._id },
        { user: b._id, conversation: conversation._id },
    ]);

    return conversation;
};

export const connectSocket = async (user) => {
    const port = server.address().port;
    const socket = createClient(`http://127.0.0.1:${port}`, {
        auth: { token: tokenFor(user) },
        transports: ["websocket"],
        forceNew: true,
    });

    await new Promise((resolve, reject) => {
        socket.on("connect", resolve);
        socket.on("connect_error", reject);
    });

    return socket;
};

export const wait = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));
