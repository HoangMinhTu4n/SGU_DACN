import mongoose from "mongoose";

// B2.5: state per-user tách khỏi Conversation.unreadCount (Map) sang collection riêng.
// Giai đoạn chuyển tiếp vẫn dual-write với Conversation để giữ contract frontend.
const conversationMemberSchema = new mongoose.Schema({
    conversation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true,
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    unreadCount: {
        type: Number,
        default: 0,
        min: 0,
    },
    lastReadAt: {
        type: Date,
        default: null,
    },
}, { timestamps: true });

conversationMemberSchema.index({ conversation: 1, user: 1 }, { unique: true });
conversationMemberSchema.index({ user: 1 });

const ConversationMember = mongoose.model("ConversationMember", conversationMemberSchema);
export default ConversationMember;
