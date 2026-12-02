import { logger } from '../libs/logger.js';
import { uploadImageFromBuffer, deleteCloudinaryFile } from "../middlewares/uploadMiddleware.js";
import User from "../models/User.js";
import Participant from "../models/Participant.js";
import { io } from "../socket/index.js";
import { escapeRegex } from "../utils/validate.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
const PHONE_REGEX = /^[0-9+()\-\s]{8,20}$/;

const emitUserProfileUpdatedToConversations = async ({ userId, userPayload }) => {
    const conversationIds = await Participant.find({ user: userId, deletedAt: null })
        .distinct("conversation");

    conversationIds.forEach((conversationId) => {
        io.to(conversationId.toString()).emit("conversation:user-profile-updated", {
            conversationId: conversationId.toString(),
            user: userPayload,
        });
    });
};

export const authMe = async (req, res) => {
    try {
        const user = req.user; // Đã được xác thực bởi middleware
        return res.status(200).json({ user });
    } catch (error) {
        logger.error('Lỗi khi lấy thông tin người dùng:', error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
};


export const searchUserByUsername = async (req, res) => {
    try {
        const { username } = req.query;

        if(!username || username.trim() === "") {
            return res.status(400).json({ message: "Tham số username không được để trống" });
        }

        const normalized = String(username).trim().toLowerCase();
        const user = await User.find({
            username: { $regex: `^${escapeRegex(normalized)}`, $options: "i" },
            status: "active",
        })
            .select("_id displayName username avatarUrl")
            .limit(20);

        // Giữ `user` để tương thích client hiện tại, `users` cho kết quả prefix.
        return res.status(200).json({ user: user[0] ?? null, users: user });
    } catch (error) {
        logger.error('Lỗi khi tìm kiếm người dùng:', error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
}

export const uploadAvatar = async (req, res) => {
    try {
        const file = req.file;
        const userId = req.user._id;

        if(!file) {
            return res.status(400).json({ message: "Không có file nào được tải lên" });
        }

        const result = await uploadImageFromBuffer(file.buffer);

        // returnDocument: "before" trả về avatarId đang có ngay trước khi ghi.
        // Hai upload đồng thời sẽ mỗi lần xóa đúng avatar của chính nó, không xóa nhầm.
        const previousUser = await User.findByIdAndUpdate(
            userId,
            {
                avatarUrl: result.secure_url,
                avatarId: result.public_id,
            },
            { returnDocument: "before" }
        ).select("avatarId");

        if (!previousUser) {
            if (result?.public_id) {
                await deleteCloudinaryFile(result.public_id);
            }
            return res.status(404).json({ message: "Người dùng không tồn tại" });
        }

        if (previousUser.avatarId && previousUser.avatarId !== result.public_id) {
            await deleteCloudinaryFile(previousUser.avatarId);
        }

        await emitUserProfileUpdatedToConversations({
            userId,
            userPayload: {
                _id: userId.toString(),
                avatarUrl: result.secure_url,
            },
        });

        return res.status(200).json({ avatarUrl: result.secure_url });
    } catch (error) {
        logger.error('Lỗi khi cập nhật avatar:', error);

        if (error?.name === "TimeoutError" || error?.http_code === 499) {
            return res.status(504).json({ message: "Upload avatar bị timeout, vui lòng thử lại" });
        }

        return res.status(500).json({ message: "Upload avatar thất bại" });
    }
};

export const updateUserProfile = async (req, res) => {
    try {
        const userId = req.user._id;
        const { displayName, username, email, phone, bio } = req.body;

        const hasPayload = [displayName, username, email, phone, bio].some((field) => field !== undefined);
        if (!hasPayload) {
            return res.status(400).json({ message: "Không có dữ liệu hợp lệ để cập nhật" });
        }

        const setData = {};
        const unsetData = {};

        if (displayName !== undefined) {
            const normalizedDisplayName = String(displayName).trim();
            if (!normalizedDisplayName) {
                return res.status(400).json({ message: "Tên hiển thị không được để trống" });
            }

            setData.displayName = normalizedDisplayName;
        }

        if (username !== undefined) {
            const normalizedUsername = String(username).trim().toLowerCase();
            if (!USERNAME_REGEX.test(normalizedUsername)) {
                return res.status(400).json({ message: "Tên người dùng chỉ gồm chữ thường, số, dấu gạch dưới và dài 3-30 ký tự" });
            }

            const existedUsername = await User.findOne({
                username: normalizedUsername,
                _id: { $ne: userId },
            }).select("_id");

            if (existedUsername) {
                return res.status(409).json({ message: "Tên người dùng đã tồn tại" });
            }

            setData.username = normalizedUsername;
        }

        if (email !== undefined) {
            const normalizedEmail = String(email).trim().toLowerCase();
            if (!EMAIL_REGEX.test(normalizedEmail)) {
                return res.status(400).json({ message: "Email không hợp lệ" });
            }

            const existedEmail = await User.findOne({
                email: normalizedEmail,
                _id: { $ne: userId },
            }).select("_id");

            if (existedEmail) {
                return res.status(409).json({ message: "Email đã được sử dụng" });
            }

            setData.email = normalizedEmail;
        }

        if (phone !== undefined) {
            const normalizedPhone = String(phone).trim();

            if (!normalizedPhone) {
                unsetData.phone = 1;
            } else {
                if (!PHONE_REGEX.test(normalizedPhone)) {
                    return res.status(400).json({ message: "Số điện thoại không hợp lệ" });
                }

                const existedPhone = await User.findOne({
                    phone: normalizedPhone,
                    _id: { $ne: userId },
                }).select("_id");

                if (existedPhone) {
                    return res.status(409).json({ message: "Số điện thoại đã được sử dụng" });
                }

                setData.phone = normalizedPhone;
            }
        }

        if (bio !== undefined) {
            const normalizedBio = String(bio).trim();

            if (normalizedBio.length > 500) {
                return res.status(400).json({ message: "Giới thiệu không được vượt quá 500 ký tự" });
            }

            setData.bio = normalizedBio;
        }

        const updateQuery = {};
        if (Object.keys(setData).length > 0) {
            updateQuery.$set = setData;
        }

        if (Object.keys(unsetData).length > 0) {
            updateQuery.$unset = unsetData;
        }

        if (Object.keys(updateQuery).length === 0) {
            return res.status(400).json({ message: "Không có dữ liệu hợp lệ để cập nhật" });
        }

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            updateQuery,
            { returnDocument: "after", runValidators: true }
        ).select("-hashedPassword");

        if (!updatedUser) {
            return res.status(404).json({ message: "Người dùng không tồn tại" });
        }

        await emitUserProfileUpdatedToConversations({
            userId,
            userPayload: {
                _id: updatedUser._id.toString(),
                displayName: updatedUser.displayName,
                username: updatedUser.username,
                avatarUrl: updatedUser.avatarUrl,
            },
        });

        return res.status(200).json({
            message: "Cập nhật thông tin thành công",
            user: updatedUser,
        });
    } catch (error) {
        logger.error("Lỗi khi cập nhật thông tin user:", error);
        return res.status(500).json({ message: "Cập nhật thông tin thất bại" });
    }
};

