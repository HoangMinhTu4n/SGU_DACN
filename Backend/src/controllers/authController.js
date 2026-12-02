import { logger } from '../libs/logger.js';
import User from "../models/User.js";
import { hashPassword, comparePassword, hashToken } from "../utils/hash.js";
import Session from "../models/Session.js";
import crypto from "crypto";
import { isObjectId } from "../utils/validate.js";
import { signAccessToken } from "../utils/token.js";
import { config } from "../config/index.js";
import { io } from "../socket/index.js";

const { accessTokenTtl, refreshTokenTtlMs, refreshGraceMs, maxSessionsPerUser } = config.auth;
const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HASHED_TOKEN_REGEX = /^[a-f0-9]{64}$/;

const cookieOptions = () => ({
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    maxAge: refreshTokenTtlMs,
    path: "/",
});

const createSession = async (userId) => {
    const refreshToken = crypto.randomBytes(64).toString("hex");

    await Session.create({
        userId,
        refreshToken: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshTokenTtlMs),
    });

    return refreshToken;
};

const normalizeStoredToken = (value) => (
    HASHED_TOKEN_REGEX.test(value) ? value : hashToken(value)
);

export const signUp = async (req, res) => {
    try {
        const { username, password, email, firstName, lastName } = req.body;

        if (!username || !password || !email || !firstName || !lastName) {
            return res.status(400).json({ message: "Tất cả trường không được thiếu" });
        }

        const normalizedUsername = String(username).trim().toLowerCase();
        const normalizedEmail = String(email).trim().toLowerCase();

        if (!USERNAME_REGEX.test(normalizedUsername)) {
            return res.status(400).json({ message: "Tên người dùng không hợp lệ" });
        }

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({ message: "Email không hợp lệ" });
        }

        if (String(password).length < 6) {
            return res.status(400).json({ message: "Mật khẩu phải có ít nhất 6 ký tự" });
        }

        const existingUser = await User.findOne({
            $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
        }).select("_id");

        if (existingUser) {
            return res.status(409).json({ message: "Username hoặc email đã tồn tại" });
        }

        await User.create({
            username: normalizedUsername,
            hashedPassword: await hashPassword(String(password)),
            email: normalizedEmail,
            displayName: `${String(firstName).trim()} ${String(lastName).trim()}`.trim(),
        });

        return res.status(201).json({ message: "Đăng ký thành công" });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({ message: "Username hoặc email đã tồn tại" });
        }

        logger.error("Lỗi khi đăng ký:", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const signIn = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: "Tất cả trường không được thiếu" });
        }

        const existingUser = await User.findOne({ username: String(username).trim().toLowerCase() });

        // Dùng chung một message cho mọi trường hợp để không lộ user tồn tại hay không.
        const invalidMessage = { message: "Tên tài khoản hoặc mật khẩu không chính xác" };
        if (!existingUser || existingUser.status !== "active") {
            return res.status(401).json(invalidMessage);
        }

        const isPasswordValid = await comparePassword(String(password), existingUser.hashedPassword);
        if (!isPasswordValid) {
            return res.status(401).json(invalidMessage);
        }

        const accessToken = signAccessToken(existingUser._id);
        const refreshToken = await createSession(existingUser._id);

        // Giới hạn số session hoạt động/user (giữ 10 session gần nhất).
        const sessions = await Session.find({ userId: existingUser._id })
            .sort({ createdAt: -1 })
            .select("_id");
        if (sessions.length > maxSessionsPerUser) {
            await Session.deleteMany({
                _id: { $in: sessions.slice(maxSessionsPerUser).map((item) => item._id) },
            });
        }

        res.cookie("refreshToken", refreshToken, cookieOptions());

        return res.status(200).json({
            message: `Người dùng ${existingUser.displayName} đăng nhập thành công`,
            accessToken,
        });
    } catch (error) {
        logger.error("Lỗi khi đăng nhập:", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const signOut = async (req, res) => {
    try {
        const token = req.cookies?.refreshToken;

        if (token) {
            const hashed = hashToken(token);
            const filter = {
                $or: [
                    { refreshToken: hashed },
                    { refreshToken: token },
                    { previousRefreshToken: hashed },
                    { previousRefreshToken: token },
                ],
            };

            // Lấy userId trước khi xóa để thu hồi luôn socket đang sống.
            const session = await Session.findOne(filter).select("userId");
            await Session.deleteOne(filter);

            if (session?.userId) {
                const room = session.userId.toString();
                io.to(room).emit("force-logout", { reason: "signed-out" });
                io.in(room).disconnectSockets(true);
            }
        }

        res.clearCookie("refreshToken", cookieOptions());
        return res.sendStatus(204);
    } catch (error) {
        logger.error("Lỗi khi đăng xuất:", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const refreshToken = async (req, res) => {
    try {
        const token = req.cookies?.refreshToken;
        if (!token) {
            return res.status(401).json({ message: "Token không tồn tại" });
        }

        const hashed = hashToken(token);
        const session = await Session.findOne({
            $or: [
                { refreshToken: hashed },
                { refreshToken: token },
                { previousRefreshToken: hashed },
                { previousRefreshToken: token },
            ],
        });

        if (!session) {
            return res.status(403).json({ message: "Token không hợp lệ hoặc đã hết hạn" });
        }

        const now = new Date();
        if (session.expiresAt < now) {
            await Session.deleteOne({ _id: session._id });
            res.clearCookie("refreshToken", cookieOptions());
            return res.status(403).json({ message: "Token đã hết hạn" });
        }

        // Nếu dùng token cũ trong grace window, vẫn cấp access token mới và rotate tiếp.
        const isPrevious = session.previousRefreshToken === hashed || session.previousRefreshToken === token;
        if (isPrevious && (!session.previousExpiresAt || session.previousExpiresAt < now)) {
            return res.status(403).json({ message: "Token đã bị thay thế" });
        }

        if (!isObjectId(session.userId)) {
            return res.status(403).json({ message: "Phiên đăng nhập không hợp lệ" });
        }

        const user = await User.findOne({ _id: session.userId, status: "active" }).select("_id");
        if (!user) {
            await Session.deleteOne({ _id: session._id });
            res.clearCookie("refreshToken", cookieOptions());
            return res.status(403).json({ message: "Tài khoản không còn hoạt động" });
        }

        // Rotate: token cũ chỉ còn giá trị trong refreshGraceMs để xử lý refresh đồng thời.
        const previousHash = normalizeStoredToken(session.refreshToken);
        const nextRefreshToken = crypto.randomBytes(64).toString("hex");

        session.refreshToken = hashToken(nextRefreshToken);
        session.previousRefreshToken = previousHash;
        session.previousExpiresAt = new Date(Date.now() + refreshGraceMs);
        session.expiresAt = new Date(Date.now() + refreshTokenTtlMs);
        await session.save();

        const accessToken = signAccessToken(session.userId);

        res.cookie("refreshToken", nextRefreshToken, cookieOptions());
        return res.status(200).json({ accessToken });
    } catch (error) {
        logger.error("Làm mới token thất bại", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
};
