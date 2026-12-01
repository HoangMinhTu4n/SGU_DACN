import bcrypt from "bcrypt";
import crypto from "crypto";

const SALT_ROUNDS = 10;

export const hashPassword = async (password) => bcrypt.hash(password, SALT_ROUNDS);

export const comparePassword = async (password, hash) => bcrypt.compare(password, hash);

// Refresh token là chuỗi random, chỉ cần hash một chiều để lưu DB.
export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
