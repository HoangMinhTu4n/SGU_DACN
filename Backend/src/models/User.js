import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    hashedPassword: { type: String, required: true },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    displayName: { type: String, required: true, trim: true },
    avatarUrl: { type: String, trim: true },
    avatarId: { type: String, trim: true },
    bio: { type: String, trim: true, maxlength: 500 },
    phone: { type: String, trim: true, index: true, unique: true, sparse: true },
    status: { type: String, enum: ["active", "inactive", "banned"], default: "active" },
},
{
    timestamps: true,
}
);

const User = mongoose.model("User", userSchema);

export default User;
