import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
    conversationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true,
        index: true,
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    content: {
        type: String,
        trim: true,
    },
    type: {
        type: String,
        enum: ["text", "image", "file", "video", "audio"],
        default: "text",
    },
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

messageSchema.index({ conversationId: 1, createdAt: -1 });

const Message = mongoose.model("Message", messageSchema);
export default Message;
        