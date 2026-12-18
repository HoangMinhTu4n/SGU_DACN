import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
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
    content: {
        type: String,
        trim: true,
        maxlength: 4000,
    },
    type: {
        type: String,
        enum: ["text", "image", "file", "video", "audio"],
        default: "text",
    },
    fileName: { type: String, default: null },
    fileSize: { type: Number, default: null },
    fileUrl: {
        type: String,
        default: null,
        trim: true,
    },
    fileId: {
        type: String,
        default: null,
        trim: true,
    },
        mimeType: {
        type: String,
        default: null,
        trim: true,
    },
        isRecalled: {
            type: Boolean,
            default: false,
        },
        recalledAt: {
            type: Date,
            default: null,
        },
}, {
    timestamps: true,
});

// Cursor pagination sort là {createdAt:-1, _id:-1} → cả ba field phải nằm trong index.
messageSchema.index({ conversationId: 1, createdAt: -1, _id: -1 });

const Message = mongoose.model("Message", messageSchema);
export default Message;
        