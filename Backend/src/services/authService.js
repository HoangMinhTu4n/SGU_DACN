// Auth service: session/token logic thuần backend, không biết HTTP hay socket.
// Controller giữ việc đọc cookie, set cookie và emit socket.
import crypto from "crypto";

import Session from "../models/Session.js";
import User from "../models/User.js";
import { hashToken } from "../utils/hash.js";
import { config } from "../config/index.js";

const { refreshTokenTtlMs, refreshGraceMs, maxSessionsPerUser } = config.auth;
const HASHED_TOKEN_REGEX = /^[a-f0-9]{64}$/;

export const createSession = async (userId) => {
    const refreshToken = crypto.randomBytes(64).toString("hex");
    await Session.create({
        userId,
        refreshToken: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshTokenTtlMs),
    });
    return refreshToken;
};

export const normalizeStoredToken = (value) => (
    HASHED_TOKEN_REGEX.test(value) ? value : hashToken(value)
);

export const sessionFilterForToken = (token) => {
    const hashed = hashToken(token);
    return {
        $or: [
            { refreshToken: hashed },
            { refreshToken: token },
            { previousRefreshToken: hashed },
            { previousRefreshToken: token },
        ],
    };
};

export const findSessionByToken = (token) => Session.findOne(sessionFilterForToken(token));
export const deleteSessionByToken = (token) => Session.deleteOne(sessionFilterForToken(token));
export const deleteSessionById = (sessionId) => Session.deleteOne({ _id: sessionId });

export const trimSessions = async (userId) => {
    const sessions = await Session.find({ userId })
        .sort({ createdAt: -1 })
        .select("_id");
    if (sessions.length <= maxSessionsPerUser) {
        return 0;
    }

    const result = await Session.deleteMany({
        _id: { $in: sessions.slice(maxSessionsPerUser).map((item) => item._id) },
    });
    return result.deletedCount || 0;
};

export const isExpired = (session, now = new Date()) => session.expiresAt < now;

export const isPreviousUsable = (session, { hashed, raw }, now = new Date()) => {
    const isPrevious = session.previousRefreshToken === hashed
        || session.previousRefreshToken === raw;
    if (!isPrevious) return false;
    return !session.previousExpiresAt || session.previousExpiresAt >= now;
};

// Rotate: token cũ chỉ có giá trị trong grace window để xử lý refresh đồng thời.
export const rotateSession = async (session) => {
    const previousHash = normalizeStoredToken(session.refreshToken);
    const nextToken = crypto.randomBytes(64).toString("hex");
    const now = Date.now();

    session.refreshToken = hashToken(nextToken);
    session.previousRefreshToken = previousHash;
    session.previousExpiresAt = new Date(now + refreshGraceMs);
    session.expiresAt = new Date(now + refreshTokenTtlMs);
    await session.save();

    return nextToken;
};

export const findActiveUserById = (userId) => (
    User.findOne({ _id: userId, status: "active" }).select("_id")
);
