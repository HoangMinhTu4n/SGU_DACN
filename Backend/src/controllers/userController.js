import { uploadImageFromBuffer } from "../middlewares/uploadMiddleware.js";
import User from "../models/User.js";

export const authMe = async (req, res) => {
    try {
        const user = req.user; // Đã được xác thực bởi middleware
        return res.status(200).json({ user });
    } catch (error) {
        console.error('Lỗi khi lấy thông tin người dùng:', error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
};


export const searchUserByUsername = async (req, res) => {
    try {
        const { username } = req.query;

        if(!username || username.trim() === "") {
            return res.status(400).json({ message: "Tham số username không được để trống" });
        }

        // const friend = await Friend.findOne({
        //     $or: [
        //         { userA: req.user._id, userB: user._id },
        //         { userA: user._id, userB: req.user._id },
        //     ]
        // });

        const user = await User.findOne({username}).select(
            "_id displayName username avatarUrl"
        );

        return res.status(200).json({ user });
    } catch (error) {
        console.error('Lỗi khi tìm kiếm người dùng:', error);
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

        const updatedUser = await User.findByIdAndUpdate(
            userId,
            { 
                avatarUrl: result.secure_url,
                avatarId: result.public_id,
            },
            { new: true }
        ).select("avatarUrl");

        if(!updatedUser.avatarUrl) {
            return res.status(404).json({ message: "Avatar trả về null" });
        }

        return res.status(200).json({ avatarUrl: updatedUser.avatarUrl });
    } catch (error) {
        console.error('Lỗi khi cập nhật avatar:', error);

        if (error?.name === "TimeoutError" || error?.http_code === 499) {
            return res.status(504).json({ message: "Upload avatar bị timeout, vui lòng thử lại" });
        }

        return res.status(500).json({ message: "Upload avatar thất bại" });
    }
};
