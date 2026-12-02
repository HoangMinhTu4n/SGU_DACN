import jwt from "jsonwebtoken";
import { config } from "../config/index.js";

// Một nơi duy nhất để verify/ký access token cho cả REST và Socket.IO.
// Dùng dạng sync trong try/catch: callback async làm lỗi DB thoát khỏi catch.
export const verifyAccessToken = (token) => jwt.verify(token, config.accessTokenSecret);

export const signAccessToken = (userId) => jwt.sign(
    { userId },
    config.accessTokenSecret,
    { expiresIn: config.auth.accessTokenTtl },
);
