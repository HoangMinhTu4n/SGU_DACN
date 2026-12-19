import mongoose from "mongoose";
import Conversation from "./Conversation.js";

const callSchema = new mongoose.Schema({
    callBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    ConversationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true,
    },
    type: {
        type: String,
        enum: ["audio", "video"],
        required: true,
    },
    status: {
        type: String,
        // initiated: cuộc gọi đã được tạo nhưng chưa bắt đầu, ringing: đang đổ chuông, 
        // ongoing: cuộc gọi đang diễn ra, ended: cuộc gọi đã kết thúc
        enum: ["initiated", "ringing", "ongoing", "ended"],
        required: true,
    },
    roomId: {
        type: String,
        required: true,
        unique: true,
    },
    startTime: {
        type: Date,
    },
    endTime: {
        type: Date,
    },
}, {
    timestamps: true,
});

// Index này giúp tối ưu hóa việc truy vấn cuộc gọi theo ConversationId và sắp xếp theo thời gian tạo giảm dần (mới nhất trước)
callSchema.index({ ConversationId: 1, createdAt: -1 });

// Alias `conversationId` (camelCase) cho `ConversationId` lịch sử, để code đọc
// không phân biệt hoa/thường. Field lưu trong DB vẫn là `ConversationId`.
callSchema.virtual("conversationId")
    .get(function () { return this.ConversationId; })
    .set(function (value) { this.ConversationId = value; });

// Index này giúp tối ưu hóa việc truy vấn cuộc gọi theo người gọi (callBy)
callSchema.index({ callBy: 1 });

// Call timeout job và hasSharedActiveCall lọc theo status + createdAt.
callSchema.index({ status: 1, createdAt: -1 });

const Call = mongoose.model("Call", callSchema);
export default Call;
       