import mongoose from "mongoose";

const callParticipantSchema = new mongoose.Schema({
    callId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Call",
        required: true,
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    status: {
        type: String,
        enum: ["invited","ringing", "joined", "left", "rejected", "missed"],
        required: true,
    },
    joinedAt: {
        type: Date,
    },
    leftAt: {
        type: Date,
    },
}, {
    timestamps: true,
});

// index này đảm bảo rằng mỗi người dùng chỉ có một bản ghi tham gia cho mỗi cuộc gọi, tránh trùng lặp dữ liệu
callParticipantSchema.index({ callId: 1, userId: 1 }, { unique: true });

// Index này giúp tối ưu hóa việc truy vấn tất cả người tham gia của một cuộc gọi cụ thể
callParticipantSchema.index({ callId: 1 });

// Index này giúp tối ưu hóa việc truy vấn tất cả cuộc gọi mà một người dùng cụ thể đã tham gia
callParticipantSchema.index({ userId: 1 });

const CallParticipant = mongoose.model("CallParticipant", callParticipantSchema);
export default CallParticipant;