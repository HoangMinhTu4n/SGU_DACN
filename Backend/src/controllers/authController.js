import User from '../models/User.js';
import { hashPassword, comparePassword } from '../utils/hash.js';
import jwt from 'jsonwebtoken';
import Session from '../models/Session.js';
import crypto from 'crypto';    

const ACCESS_TOKEN_TTL = '15m'; // 15 phút
const REFRESH_TOKEN_TTL = 14 * 24 * 60 * 60 * 1000; // 14 ngày (tính bằng giây)

export const signUp = async (req, res) => {
    try {
        const { username, password, email, firstName, lastName } = req.body;
        console.log(req.body);

        if (!username || !password || !email || !firstName || !lastName) {
            console.log(username, password, email, firstName, lastName);
            return res.status(400).json({ message: "Tất cả trường không được thiếu" });
        }

        //Kiểm tra username đã tồn tại chưa
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(409).json({ message: "Username đã tồn tại" });
        }

        //Mã hóa mật khẩu
        const hashedPassword = await hashPassword(password);

        //Tạo người dùng mới
        await User.create({
            username,
            hashedPassword,
            email,
            displayName: `${firstName} ${lastName}`,
        });

        return res.status(204).json({ message: "Đăng ký thành công" });


    } catch (error) {
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const signIn = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: "Tất cả trường không được thiếu" });
        }

        //Kiểm tra người dùng có tồn tại không
        const existingUser = await User.findOne({ username });
        if (!existingUser) {
            return res.status(401).json({ message: "Người dùng không tồn tại" });
        }

        //So sánh mật khẩu
        const isPasswordValid = await comparePassword(password, existingUser.hashedPassword);
        if (!isPasswordValid) {
            return res.status(401).json({ message: "Mật khẩu hoặc tên tài khoản không chính xác" });
        }

        //Nếu khớp tạo jwt hoặc session ở đây
        const accessToken = jwt.sign({userId: existingUser._id}, process.env.ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_TTL });

        //Tạo refresh token
        const refreshToken = crypto.randomBytes(64).toString('hex');

        //Tạo session mới để lưu refresh token
        await Session.create({
            userId: existingUser._id,
            refreshToken,
            expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL),
        });

        //Trả refresh token cho client về trong cookie
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: true,
            sameSite: 'none',
            maxAge: REFRESH_TOKEN_TTL,
        });

        //Trả access token về trong response
        return res.status(200).json({ message: `Người dùng ${existingUser.displayName} đăng nhập thành công`, accessToken });

    } catch (error) {
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const signOut = async (req, res) => {
    try {
        //lấy refresh token từ cookie
        const token = req.cookies?.refreshToken;

        if(token){
            //Xóa refresh token trong session
            await Session.deleteOne({ refreshToken: token });

            //Xóa cookie
            res.clearCookie('refreshToken');
        }
        
        return res.sendStatus(204);
    } catch (error) {
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const refreshToken = async (req, res) => {
    try {
        //Lấy refresh token từ cookie
        const token = req.cookies?.refreshToken;
        if (!token) {
            return res.status(401).json({ message: "Token không tồn tại" });
        }

        //so sánh token với refresh token trong database
        const session = await Session.findOne({ refreshToken: token });
        if (!session) {
            return res.status(403).json({ message: "Token không hợp lệ hoặc đã hết hạn" });
        }

        //Kiểm tra thời hạn token
        if (session.expiresAt < new Date()) {
            return res.status(403).json({ message: "Token đã hết hạn" });   
        }

        //Tạo mới access token
        const accessToken = jwt.sign({ userId: session.userId }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_TTL });

        return res.status(200).json({ accessToken });
    } catch (error) {
        console.error("Làm mới token thất bại", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi hệ thống" });
    }
};


