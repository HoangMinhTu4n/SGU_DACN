import User from "../models/User.js";
import { hashPassword, comparePassword, hashToken } from "../utils/hash.js";
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import { isObjectId } from "../utils/validate.js";
import { signAccessToken } from "../utils/token.js";
import { config } from "../config/index.js";
import { io } from "../libs/runtime.js";
import { emitCallEnded } from "../utils/socketEvents.js";
import { AppError } from "../libs/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
    createSession,
    findSessionByToken,
    deleteSessionByToken,
    deleteSessionById,
    trimSessions,
    isExpired,
    isPreviousUsable,
    rotateSession,
    findActiveUserById,
} from "../services/authService.js";

const { refreshTokenTtlMs } = config.auth;
const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const cookieOptions = () => ({
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    maxAge: refreshTokenTtlMs,
    path: "/",
});

export const signUp = asyncHandler(async (req, res) => {
    const { username, password, email, firstName, lastName } = req.body;

    if (!username || !password || !email || !firstName || !lastName) {
        throw AppError.badRequest("Tất cả trường không được thiếu");
    }

    const normalizedUsername = String(username).trim().toLowerCase();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (!USERNAME_REGEX.test(normalizedUsername)) {
        throw AppError.badRequest("Tên người dùng không hợp lệ");
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
        throw AppError.badRequest("Email không hợp lệ");
    }

    if (String(password).length < 6) {
        throw AppError.badRequest("Mật khẩu phải có ít nhất 6 ký tự");
    }

    const existingUsers = await User.find({
        $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
    }).select("username email");

    const fields = [];
    if (existingUsers.some((user) => user.username === normalizedUsername)) fields.push("username");
    if (existingUsers.some((user) => user.email === normalizedEmail)) fields.push("email");
    if (fields.length) {
        throw new AppError("Tên đăng nhập hoặc email đã được sử dụng", 409, "SIGNUP_CONFLICT", { fields });
    }

    try {
        await User.create({
            username: normalizedUsername,
            hashedPassword: await hashPassword(String(password)),
            email: normalizedEmail,
            displayName: `${String(firstName).trim()} ${String(lastName).trim()}`.trim(),
        });
    } catch (error) {
        if (error?.code === 11000) {
            const fields = ["username", "email"].filter((field) => Object.hasOwn(error.keyPattern ?? {}, field));
            throw new AppError("Tên đăng nhập hoặc email đã được sử dụng", 409, "SIGNUP_CONFLICT", { fields });
        }
        throw error;
    }

    return res.status(201).json({ message: "Đăng ký thành công" });
});

export const signIn = asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        throw AppError.badRequest("Tất cả trường không được thiếu");
    }

    const existingUser = await User.findOne({ username: String(username).trim().toLowerCase() });

    // Dùng chung một message cho mọi trường hợp để không lộ user tồn tại hay không.
    const invalidMessage = "Tên tài khoản hoặc mật khẩu không chính xác";
    if (!existingUser || existingUser.status !== "active") {
        throw new AppError(invalidMessage, 401);
    }

    const isPasswordValid = await comparePassword(String(password), existingUser.hashedPassword);
    if (!isPasswordValid) {
        throw new AppError(invalidMessage, 401);
    }

    const accessToken = signAccessToken(existingUser._id);
    const refreshToken = await createSession(existingUser._id);

    // Giới hạn số session hoạt động/user (giữ session gần nhất).
    await trimSessions(existingUser._id);

    res.cookie("refreshToken", refreshToken, cookieOptions());

    return res.status(200).json({
        message: `Người dùng ${existingUser.displayName} đăng nhập thành công`,
        accessToken,
    });
});

export const signOut = asyncHandler(async (req, res) => {
    const token = req.cookies?.refreshToken;

    if (token) {
        // Lấy userId trước khi xóa để thu hồi luôn socket đang sống.
        const session = await findSessionByToken(token).select("userId");
        await deleteSessionByToken(token);

        if (session?.userId) {
            const room = session.userId.toString();

            // Báo kết thúc các call đang active trước khi disconnect để peer dọn UI/room.
            const activeCallIds = await CallParticipant.distinct("callId", {
                userId: session.userId,
                status: { $in: ["invited", "ringing", "joined"] },
            });
            if (activeCallIds.length > 0) {
                const calls = await Call.find({
                    _id: { $in: activeCallIds },
                    status: { $in: ["initiated", "ringing", "ongoing"] },
                });
                await Promise.all(calls.map(async (call) => {
                    const participants = await CallParticipant.find({ callId: call._id })
                        .populate({ path: "userId", select: "displayName avatarUrl" });
                    emitCallEnded(io, call, {
                        ...call.toObject({ flattenMaps: true }),
                        participants,
                        reason: "force-logout",
                    });
                }));
            }

            io.to(room).emit("force-logout", { reason: "signed-out" });
            io.in(room).disconnectSockets(true);
        }
    }

    res.clearCookie("refreshToken", cookieOptions());
    return res.sendStatus(204);
});

export const refreshToken = asyncHandler(async (req, res) => {
    const token = req.cookies?.refreshToken;
    if (!token) {
        throw new AppError("Token không tồn tại", 401);
    }

    const session = await findSessionByToken(token);
    if (!session) {
        throw AppError.forbidden("Token không hợp lệ hoặc đã hết hạn");
    }

    const now = new Date();
    if (isExpired(session, now)) {
        await deleteSessionById(session._id);
        res.clearCookie("refreshToken", cookieOptions());
        throw AppError.forbidden("Token đã hết hạn");
    }

    // Nếu dùng token cũ trong grace window, vẫn cấp access token mới và rotate tiếp.
    const hashed = hashToken(token);
    if (!isPreviousUsable(session, { hashed, raw: token }, now)
        && (session.previousRefreshToken === hashed || session.previousRefreshToken === token)) {
        throw AppError.forbidden("Token đã bị thay thế");
    }

    if (!isObjectId(session.userId)) {
        throw AppError.forbidden("Phiên đăng nhập không hợp lệ");
    }

    const user = await findActiveUserById(session.userId);
    if (!user) {
        await deleteSessionById(session._id);
        res.clearCookie("refreshToken", cookieOptions());
        throw AppError.forbidden("Tài khoản không còn hoạt động");
    }

    const nextRefreshToken = await rotateSession(session);
    const accessToken = signAccessToken(session.userId);

    res.cookie("refreshToken", nextRefreshToken, cookieOptions());
    return res.status(200).json({ accessToken });
});
