import jwt from 'jsonwebtoken';
import User from '../models/User.js';

//Xác minh user 
export const protectedRoute = async (req, res, next) => {
    try {
        //Lấy token từ header
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

        if(!token) {
            return res.status(401).json({ message: "Không tìm thấy access token" });
        }

        //Xác minh token hợp lệ
        jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, async (err, decoded) => {
            if (err) {
                console.error('Lỗi xác minh JWT:', err);
                return res.status(403).json({ message: "Access token không hợp lệ hoặc hết hạn" });
            }

            //Tìm user
            const user = await User.findById(decoded.userId).select('-hashedPassword');

            if(!user) {
                return res.status(404).json({ message: "Người dùng không tồn tại" });
            }

            //Trả user về trong req
            req.user = user;
            next();
        });

    } catch (error) {
        console.error('Lỗi khi xác thực JWT trong authmiddleware:', error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
};