import { logger } from '../libs/logger.js';
import User from "../models/User.js";
import { verifyAccessToken } from "../utils/token.js";

export const socketAuthMiddleware = async (socket, next) => {
    try {
        const token = socket.handshake.auth?.token;
        if (!token) {
            return next(new Error("Authentication error: Token không tồn tại"));
        }

        const decoded = verifyAccessToken(token);
        if (!decoded?.userId) {
            return next(new Error("Authentication error: Token không hợp lệ"));
        }

        const user = await User.findOne({ _id: decoded.userId, status: "active" })
            .select("-hashedPassword");
        if (!user) {
            return next(new Error("Authentication error: Người dùng không tồn tại hoặc đã bị khóa"));
        }

        socket.user = user;
        return next();
    } catch (error) {
        logger.error("Lỗi xác thực jwt trong socketMiddleware:", error);
        return next(new Error("Unauthorized: Lỗi xác thực token"));
    }
};
