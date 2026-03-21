export const authMe = async (req, res) => {
    try {
        const user = req.user; // Đã được xác thực bởi middleware
        return res.status(200).json({ user });
    } catch (error) {
        console.error('Lỗi khi lấy thông tin người dùng:', error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
};


export const test = async (req, res) => {
    return res.sendStatus(204);
};
