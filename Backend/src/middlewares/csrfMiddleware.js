import { config } from "../config/index.js";

// Cookie được dùng cho refresh token và sign-out. Chặn request cross-origin
// từ site khác (mobile app không gửi Origin nên vẫn đi qua).
export const cookieOriginGuard = (req, res, next) => {
    const origin = req.headers.origin;
    const allowed = config.clientOrigins;

    if (!origin || allowed.length === 0) {
        return next();
    }

    if (!allowed.includes(origin)) {
        return res.status(403).json({ message: "Origin không hợp lệ" });
    }

    return next();
};
