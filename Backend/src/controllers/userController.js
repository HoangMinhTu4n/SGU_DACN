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
