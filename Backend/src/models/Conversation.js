import mongoose from "mongoose";

const groupSchema = new mongoose.Schema({
    name: {
        type: String,
        trim: true,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
}, {
    _id: false,
});

const lastMessageSchema = new mongoose.Schema({
    _id: { type: mongoose.Schema.Types.ObjectId },
    content: {
        type: String,
        default: null,
    },
    createdAt: {
        type: Date,
        default: null,
    },
    senderId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
    }
}, { _id: false });

const conversationSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ["private", "group"],
        required: true,
    },
    // Khóa deterministic của cặp user cho chat 1-1: `${minId}:${maxId}`.
    key: { type: String },
    deletedAt: { type: Date, default: null },
    group: {
        type: groupSchema,
    },
    lastMessageAt: {
        type: Date,
    },
    seenby: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
    ],
    lastMessage:{
        type: lastMessageSchema,
        default: null,
    },
    unreadCount: {
        type: Map,
        of: Number,
        default: {},
    }
}, {
    timestamps: true,
});

conversationSchema.index({ lastMessageAt: -1 });
conversationSchema.index({ key: 1 }, { unique: true, sparse: true });

const Conversation = mongoose.model("Conversation", conversationSchema);
export default Conversation;