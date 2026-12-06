import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";

import { app } from "./socket/index.js";
import { protectedRoute } from "./middlewares/authMiddleware.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorMiddleware.js";
import { cookieOriginGuard } from "./middlewares/csrfMiddleware.js";
import { createRateLimiter } from "./utils/rateLimiter.js";
import { config } from "./config/index.js";
import { requestId } from "./middlewares/requestId.js";
import { setCloudinary } from "./libs/runtime.js";
import authRoute from "./routes/authRoute.js";
import userRoute from "./routes/userRoute.js";
import friendRoute from "./routes/friendRoute.js";
import messageRoute from "./routes/messageRoute.js";
import conversationRoute from "./routes/conversationRoute.js";
import callRoute from "./routes/callRoute.js";

let configured = false;

// Đăng ký middleware/route vào app dùng chung với Socket.IO.
// Gọi nhiều lần (ví dụ trong test) không nhân đôi route.
export const configureApp = () => {
    if (configured) {
        return app;
    }
    configured = true;

    // Render/Vercel đứng sau reverse proxy: nếu không khai báo, req.ip sẽ là IP proxy
    // → mọi user dùng chung một bucket rate limit.
    app.set("trust proxy", config.trustProxy);

    app.use(requestId);
    app.use(helmet());
    app.use(express.json());
    app.use(cookieParser());
    app.use(cors({ origin: config.corsOrigin, credentials: true }));

    cloudinary.config({
        cloud_name: config.cloudinary.cloudName,
        api_key: config.cloudinary.apiKey,
        api_secret: config.cloudinary.apiSecret,
        timeout: config.cloudinary.timeoutMs,
        secure: config.cloudinary.secure,
    });
    setCloudinary(cloudinary);

    // Giới hạn số lượt thử đăng nhập / refresh theo IP (chưa có req.user).
    app.post("/api/auth/sign-in", createRateLimiter({
        ...config.rateLimits.signIn,
        message: "Quá nhiều lần đăng nhập thất bại, thử lại sau 15 phút",
    }));
    app.post("/api/auth/refresh", createRateLimiter({
        ...config.rateLimits.refresh,
        message: "Quá nhiều yêu cầu, vui lòng thử lại sau",
    }));
    // Rate limit gửi lời mời nằm trong friendRoute (sau protectedRoute) để
    // có thể lấy key theo userId thay vì chỉ theo IP.

    app.get("/health", (_req, res) => {
        const mongoReady = mongoose.connection.readyState === 1;
        res.status(mongoReady ? 200 : 503).json({
            status: mongoReady ? "ok" : "degraded",
            mongo: mongoReady,
        });
    });

    // Refresh/sign-out dùng cookie → cần guard chống CSRF cross-origin.
    app.use("/api/auth/refresh", cookieOriginGuard);
    app.use("/api/auth/sign-out", cookieOriginGuard);

    app.use("/api/auth", authRoute);

    app.use(protectedRoute);
    app.use("/api/users", userRoute);
    app.use("/api/friends", friendRoute);
    app.use("/api/messages", messageRoute);
    app.use("/api/conversations", conversationRoute);
    app.use("/api/calls", callRoute);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
};

export { app };
