// Cookie được dùng cho refresh token và sign-out. Chặn request cross-origin
// từ site khác (mobile app không gửi Origin nên vẫn đi qua).
export const cookieOriginGuard = (req, res, next) => {
    const origin = req.headers.origin;
    const allowed = process.env.CLIENT_URL;

    if (!origin || !allowed) {
        return next();
    }

    const allowList = allowed.split(",").map((item) => item.trim()).filter(Boolean);
    if (!allowList.includes(origin)) {
        return res.status(403).json({ message: "Origin không hợp lệ" });
    }

    return next();
};
