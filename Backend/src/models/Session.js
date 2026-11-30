import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    // Lưu hash SHA-256, client giữ token raw trong cookie.
    refreshToken: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    // Token cũ được giữ ngắn hạn để các tab refresh đồng thời không bị lỗi.
    previousRefreshToken: { type: String, default: null, sparse: true },
    previousExpiresAt: { type: Date, default: null },

}, { timestamps: true, });

//tự động xóa session khi hết hạn
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("Session", sessionSchema);
