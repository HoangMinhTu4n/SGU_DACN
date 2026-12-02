import mongoose from "mongoose";

const friendRequestSchema = new mongoose.Schema({
    from: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    to: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    message: {
        type: String,
        maxlength: 300,
    },
    // Khóa deterministic min:max — chặn cả A→B lẫn B→A concurrent.
    key: { type: String },
}, {
    timestamps: true,
});

friendRequestSchema.index({ key: 1 }, { unique: true, sparse: true });

// getFriendRequests lọc theo từng chiều.
friendRequestSchema.index({ from: 1 });
friendRequestSchema.index({ to: 1 });

const FriendRequest = mongoose.model("FriendRequest", friendRequestSchema);
export default FriendRequest;
