import { uploadImageFromBuffer, deleteCloudinaryFile } from "../middlewares/uploadMiddleware.js";
import User from "../models/User.js";
import Participant from "../models/Participant.js";
import { io } from "../libs/runtime.js";
import { escapeRegex } from "../utils/validate.js";
import { AppError } from "../libs/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { config } from "../config/index.js";
import { getBlockedUsers } from "../services/friendService.js";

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

export const authMe = asyncHandler(async (req, res) => {
    const user = req.user; // Đã được xác thực bởi middleware
    return res.status(200).json({ user });
});

export const searchUsers = asyncHandler(async (req, res) => {
    const { q, username } = req.query;
    if (q !== undefined) {
        if (typeof q !== "string" || q.length > 80) {
            throw AppError.badRequest("Nội dung tìm kiếm tối đa 80 ký tự");
        }

        const search = q.trim();
        const usernameOnly = search.startsWith("@");
        const term = usernameOnly ? search.slice(1).trim() : search;
        if (term.length < 2) {
            throw AppError.badRequest("Nhập ít nhất 2 ký tự để tìm bạn");
        }

        const { blocked, blockedBy } = await getBlockedUsers(req.user._id);
        const pattern = escapeRegex(term);
        const byUsername = { username: { $regex: `^${pattern.toLowerCase()}` } };
        const query = usernameOnly
            ? byUsername
            : { $or: [byUsername, { displayName: { $regex: pattern, $options: "i" } }] };
        const users = await User.find({
            ...query,
            _id: { $nin: [req.user._id, ...blocked, ...blockedBy] },
            status: "active",
        }).select("_id displayName username avatarUrl")
            .sort({ username: 1 })
            .limit(config.searchLimit);

        return res.status(200).json({ users });
    }

    if (!username || String(username).trim() === "") {
        throw AppError.badRequest("Tham số username không được để trống");
    }

    const normalized = String(username).trim().toLowerCase();
    const user = await User.find({
        username: { $regex: `^${escapeRegex(normalized)}`, $options: "i" },
        status: "active",
    })
        .select("_id displayName username avatarUrl")
        .limit(config.searchLimit);

    // Giữ `user` để tương thích client hiện tại, `users` cho kết quả prefix.
    return res.status(200).json({ user: user[0] ?? null, users: user });
});

export const uploadAvatar = asyncHandler(async (req, res) => {
    const file = req.file;
    const userId = req.user._id;

    if (!file) {
        throw AppError.badRequest("Không có file nào được tải lên");
    }

    let result;
    try {
        result = await uploadImageFromBuffer(file.buffer);
    } catch (error) {
        if (error?.name === "TimeoutError" || error?.http_code === 499) {
            throw new AppError("Upload avatar bị timeout, vui lòng thử lại", 504);
        }
        throw error;
    }

    // returnDocument: "before" trả về avatarId đang có ngay trước khi ghi.
    // Hai upload đồng thời sẽ mỗi lần xóa đúng avatar của chính nó, không xóa nhầm.
    const previousUser = await User.findByIdAndUpdate(
        userId,
        {
            avatarUrl: result.secure_url,
            avatarId: result.public_id,
        },
        { returnDocument: "before" },
    ).select("avatarId");

    if (!previousUser) {
        if (result?.public_id) {
            await deleteCloudinaryFile(result.public_id);
        }
        throw AppError.notFound("Người dùng không tồn tại");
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
});

export const updateUserProfile = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { displayName, username, email, phone, bio } = req.body;

    const hasPayload = [displayName, username, email, phone, bio].some((field) => field !== undefined);
    if (!hasPayload) {
        throw AppError.badRequest("Không có dữ liệu hợp lệ để cập nhật");
    }

    const setData = {};
    const unsetData = {};

    if (displayName !== undefined) {
        const normalizedDisplayName = String(displayName).trim();
        if (!normalizedDisplayName) {
            throw AppError.badRequest("Tên hiển thị không được để trống");
        }

        setData.displayName = normalizedDisplayName;
    }

    if (username !== undefined) {
        const normalizedUsername = String(username).trim().toLowerCase();
        if (!USERNAME_REGEX.test(normalizedUsername)) {
            throw AppError.badRequest("Tên người dùng chỉ gồm chữ thường, số, dấu gạch dưới và dài 3-30 ký tự");
        }

        const existedUsername = await User.findOne({
            username: normalizedUsername,
            _id: { $ne: userId },
        }).select("_id");

        if (existedUsername) {
            throw AppError.conflict("Tên người dùng đã tồn tại");
        }

        setData.username = normalizedUsername;
    }

    if (email !== undefined) {
        const normalizedEmail = String(email).trim().toLowerCase();
        if (!EMAIL_REGEX.test(normalizedEmail)) {
            throw AppError.badRequest("Email không hợp lệ");
        }

        const existedEmail = await User.findOne({
            email: normalizedEmail,
            _id: { $ne: userId },
        }).select("_id");

        if (existedEmail) {
            throw AppError.conflict("Email đã được sử dụng");
        }

        setData.email = normalizedEmail;
    }

    if (phone !== undefined) {
        const normalizedPhone = String(phone).trim();

        if (!normalizedPhone) {
            unsetData.phone = 1;
        } else {
            if (!PHONE_REGEX.test(normalizedPhone)) {
                throw AppError.badRequest("Số điện thoại không hợp lệ");
            }

            const existedPhone = await User.findOne({
                phone: normalizedPhone,
                _id: { $ne: userId },
            }).select("_id");

            if (existedPhone) {
                throw AppError.conflict("Số điện thoại đã được sử dụng");
            }

            setData.phone = normalizedPhone;
        }
    }

    if (bio !== undefined) {
        const normalizedBio = String(bio).trim();

        if (normalizedBio.length > config.maxBioLength) {
            throw AppError.badRequest(`Giới thiệu không được vượt quá ${config.maxBioLength} ký tự`);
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
        throw AppError.badRequest("Không có dữ liệu hợp lệ để cập nhật");
    }

    const updatedUser = await User.findByIdAndUpdate(
        userId,
        updateQuery,
        { returnDocument: "after", runValidators: true },
    ).select("-hashedPassword");

    if (!updatedUser) {
        throw AppError.notFound("Người dùng không tồn tại");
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
});
