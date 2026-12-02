import { logger } from '../libs/logger.js';
import User from "../models/User.js";
import { verifyAccessToken } from "../utils/token.js";

// Xác thực access token. Dùng jwt.verify dạng sync trong try/catch:
// nếu dùng callback async, lỗi từ DB query sẽ thoát khỏi try/catch này.
export const protectedRoute = async (req, res, next) => {
    try {
        const authHeader = req.headers["authorization"];
        const token = authHeader && authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({ message: "Không tìm thấy access token" });
        }

        const decoded = verifyAccessToken(token);
        if (!decoded?.userId) {
            return res.status(403).json({ message: "Access token không hợp lệ" });
        }

        // Không trả 404 để tránh cho phép enumerate user.
        const user = await User.findOne({ _id: decoded.userId, status: "active" })
            .select("-hashedPassword");

        if (!user) {
            return res.status(403).json({ message: "Người dùng không tồn tại hoặc đã bị khóa" });
        }

        req.user = user;
        return next();
    } catch (error) {
        if (error?.name === "TokenExpiredError" || error?.name === "JsonWebTokenError") {
            return res.status(403).json({ message: "Access token không hợp lệ hoặc hết hạn" });
        }

        logger.error("Lỗi khi xác thực JWT trong authMiddleware:", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
};
