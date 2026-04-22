import mongoose from "mongoose";

const participantSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    conversation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Conversation",
        required: true,
    },
    role: {
        type: String,
        enum: ["admin", "member"],
        default: "member",
    },
    deletedAt: {
        type: Date,
        default: null,
    },
}, {
    timestamps: true,
});

// Index này đảm bảo rằng một người dùng chỉ có thể tham gia một cuộc trò chuyện một lần duy nhất
participantSchema.index({ user: 1, conversation: 1 }, { unique: true });

const Participant = mongoose.model("Participant", participantSchema);
export default Participant;
