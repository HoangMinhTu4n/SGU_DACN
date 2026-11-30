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

    app.use(helmet());
    app.use(express.json());
    app.use(cookieParser());
    app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));

    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        timeout: 120000,
        secure: true,
    });

    // Giới hạn số lượt thử đăng nhập / refresh / gửi lời mời theo IP.
    app.post("/api/auth/sign-in", createRateLimiter({
        windowMs: 15 * 60 * 1000,
        max: 10,
        keyPrefix: "sign-in",
        message: "Quá nhiều lần đăng nhập thất bại, thử lại sau 15 phút",
    }));
    app.post("/api/auth/refresh", createRateLimiter({
        windowMs: 60 * 1000,
        max: 30,
        keyPrefix: "refresh",
    }));
    app.post("/api/friends/requests", createRateLimiter({
        windowMs: 60 * 1000,
        max: 10,
        keyPrefix: "friend-request",
        message: "Gửi lời mời quá nhanh, vui lòng thử lại sau",
    }));

    app.get("/health", (_req, res) => {
        res.status(200).json({ status: "ok", mongo: mongoose.connection.readyState === 1 });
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
