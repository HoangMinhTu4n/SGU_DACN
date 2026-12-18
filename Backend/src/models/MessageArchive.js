import mongoose from "mongoose";

// B2.5: tin nhắn cũ được chuyển sang collection riêng, partition theo tháng.
// Dùng _id gốc của Message để archive idempotent (upsert theo _id).
const messageArchiveSchema = new mongoose.Schema({
    conversationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true,
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    content: String,
    type: {
        type: String,
        enum: ["text", "image", "file", "video", "audio"],
        default: "text",
    },
    fileName: { type: String, default: null },
    fileSize: { type: Number, default: null },
    fileUrl: { type: String, default: null },
    fileId: { type: String, default: null },
    mimeType: { type: String, default: null },
    isRecalled: { type: Boolean, default: false },
    recalledAt: { type: Date, default: null },
    createdAt: Date,
    updatedAt: Date,
    partition: { type: String, required: true },
    archivedAt: { type: Date, default: Date.now },
    // TTL: chỉ set khi chạy archive với --ttl-days; sparse để doc không có TTL không bị xóa.
    expiresAt: { type: Date, default: null },
}, { timestamps: false });

messageArchiveSchema.index({ partition: 1, createdAt: -1 });
messageArchiveSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

const MessageArchive = mongoose.model("MessageArchive", messageArchiveSchema);
export default MessageArchive;
