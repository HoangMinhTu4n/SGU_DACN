import User from '../models/User.js';
import Friend from '../models/Friend.js';
import FriendRequest from '../models/FriendRequest.js';
import Block from '../models/Block.js';
import { io } from '../socket/index.js';

export const sendFriendRequest = async (req, res) => {
    try {
        console.log(req.body);
        const { to, message } = req.body;
        const from = req.user._id; // Lấy ID người gửi từ token đã xác thực
        if (from === to) {
            return res.status(400).json({ message: "Không thể gửi yêu cầu kết bạn cho chính mình" });
        }

        const userExists = await User.exists({ _id: to });
        if (!userExists) {
            return res.status(404).json({ message: "Người dùng không tồn tại" });
        }

        let userA = from.toString();
        let userB = to.toString();

        if (userA > userB) { // Đảm bảo userA luôn có ID nhỏ hơn userB để tránh trùng lặp trong việc lưu trữ bạn bè
            [userA, userB] = [userB, userA]; // Hoán đổi nếu userA có ID lớn hơn userB
        }

        // Kiểm tra xem đã là bạn bè hoặc đã có yêu cầu kết bạn nào giữa hai người chưa
        const [alreadyFriends, existingRequest ] = await Promise.all([
            Friend.findOne({userA, userB}), // Kiểm tra nếu đã là bạn bè
            FriendRequest.findOne({ // Kiểm tra nếu đã có yêu cầu kết bạn nào giữa hai người
                $or: [ // Kiểm tra cả hai hướng của yêu cầu kết bạn
                    {from, to}, // Yêu cầu từ người gửi đến người nhận
                    {from: to, to: from} // Yêu cầu từ người nhận đến người gửi (trường hợp người nhận đã gửi yêu cầu trước đó)
                ]
             })
        ]);

        if (alreadyFriends) {
            return res.status(400).json({ message: "Hai người đã là bạn bè" });
        }

        if (existingRequest) {
            return res.status(400).json({ message: "Đã tồn tại yêu cầu kết bạn giữa hai người" });
        }

        const request = await FriendRequest.create({ from, to, message });
        const [sent, receiver] = await Promise.all([
            FriendRequest.findOne({ from }).populate("to", "_id displayName avatarUrl username"),
            FriendRequest.findOne({ to }).populate("from", "_id displayName avatarUrl username")
        ]);
        io.to(to.toString()).emit("new-friend-request", receiver);
        return res.status(201).json({ message: "Yêu cầu kết bạn đã được gửi", sent });
    } catch (error) {
        console.error("Lỗi khi gửi yêu cầu kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const acceptFriendRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        // console.log("Request ID:", requestId);
        const userId = req.user._id; // Lấy ID người nhận từ token đã xác thực

        const request = await FriendRequest.findById(requestId);

        if (!request) {
            return res.status(404).json({ message: "Yêu cầu kết bạn không tồn tại" });
        }

        if (request.to.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Bạn không có quyền chấp nhận yêu cầu này" });
        }

        await Friend.create({
            userA: request.from,
            userB: request.to
        });

        await FriendRequest.findByIdAndDelete(requestId);

        const [from, toUser] = await Promise.all([
            User.findById(request.from).select('_id displayName avatarUrl username').lean(),
            User.findById(request.to).select('_id displayName avatarUrl username').lean()
        ]);

        if (from?._id) {
            io.to(request.to.toString()).emit("friend:accepted", { friend: from });
        }

        if (toUser?._id) {
            io.to(request.from.toString()).emit("friend:accepted", { friend: toUser });
        }
        return res.status(200).json({ message: "Yêu cầu kết bạn đã được chấp nhận",
            newFriend: {
                _id: from?._id,
                displayName: from?.displayName,
                avatarUrl: from?.avatarUrl
            },
        });
    } catch (error) {
        console.error("Lỗi khi chấp nhận yêu cầu kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const rejectFriendRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const userId = req.user._id; // Lấy ID người nhận từ token đã xác thực

        const request = await FriendRequest.findById(requestId);
        if(!request) {
            return res.status(404).json({ message: "Yêu cầu kết bạn không tồn tại" });
        }

        if(request.to.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Bạn không có quyền từ chối yêu cầu này" });
        }

        await FriendRequest.findByIdAndDelete(requestId);
        return res.status(204).json({ message: "Yêu cầu kết bạn đã được từ chối" });
    } catch (error) {
        console.error("Lỗi khi từ chối yêu cầu kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const cancelFriendRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const userId = req.user._id; // Lấy ID người gửi từ token đã xác thực

        const request = await FriendRequest.findById(requestId);
        if (!request) {
            return res.status(404).json({ message: "Yêu cầu kết bạn không tồn tại" });
        }

        if (request.from.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Bạn không có quyền hủy yêu cầu này" });
        }

        await FriendRequest.findByIdAndDelete(requestId);
        io.to(request.to.toString()).emit("cancel-friend-request", { requestId });
        return res.status(204).json({ message: "Yêu cầu kết bạn đã được hủy" });
    } catch (error) {
        console.error("Lỗi khi hủy yêu cầu kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const getFriendsList = async (req, res) => {
    try {
        const userId = req.user._id;

        const friendship = await Friend.find({
            $or: [
                { userA: userId },
                { userB: userId }
            ]
        }).populate("userA", "_id displayName avatarUrl username")
        .populate("userB", "_id displayName avatarUrl username").lean();

        if(!friendship.length) {
            return res.status(200).json({ friend: [] });
        }

        const friends = friendship.map((f) => f.userA._id.toString() === userId.toString() ? f.userB : f.userA);

        return res.status(200).json({ message: "Lấy danh sách bạn bè thành công", friends });
    } catch (error) {
        console.error("Lỗi khi lấy danh sách bạn bè", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const getFriendRequests = async (req, res) => {
    try {
        const userId = req.user._id;

        const populateFields = '_id displayName avatarUrl username';

        const [sent, received] = await Promise.all([
            FriendRequest.find({ from: userId }).populate("to", populateFields),
            FriendRequest.find({ to: userId }).populate("from", populateFields)
        ]);

        return res.status(200).json({ sent, received });
    } catch (error) {
        console.error("Lỗi khi lấy danh sách yêu cầu kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const removeFriend = async (req, res) => {
    try {
        const userId = req.user._id.toString();
        const { friendId } = req.params;

        if (!friendId) {
            return res.status(400).json({ message: "Thiếu thông tin người dùng cần hủy kết bạn" });
        }

        if (userId === friendId) {
            return res.status(400).json({ message: "Không thể hủy kết bạn với chính mình" });
        }

        const [userA, userB] = userId < friendId ? [userId, friendId] : [friendId, userId];

        const removed = await Friend.findOneAndDelete({ userA, userB });

        if (!removed) {
            return res.status(404).json({ message: "Hai người không phải là bạn bè" });
        }
        io.to(friendId).emit("friend:removed", { friendId: userId });
        io.to(userId).emit("friend:removed", { friendId });
        return res.status(200).json({ message: "Đã hủy kết bạn" });
    } catch (error) {
        console.error("Lỗi khi hủy kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const blockUser = async (req, res) => {
    try {
        const userId = req.user._id.toString();
        const { friendId } = req.params;

        if (!friendId) {
            return res.status(400).json({ message: "Thiếu thông tin người dùng cần chặn" });
        }

        if (userId === friendId) {
            return res.status(400).json({ message: "Không thể chặn chính mình" });
        }

        await Block.findOneAndUpdate(
            { blocker: userId, blocked: friendId },
            { blocker: userId, blocked: friendId },
            { upsert: true, new: true }
        );

        io.to(friendId).emit("friend:blocked", { blockerId: userId, blockedId: friendId });
        io.to(userId).emit("friend:blocked", { blockerId: userId, blockedId: friendId });

        return res.status(200).json({ message: "Đã chặn người dùng" });
    } catch (error) {
        console.error("Lỗi khi chặn người dùng", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const unblockUser = async (req, res) => {
    try {
        const userId = req.user._id.toString();
        const { friendId } = req.params;

        if (!friendId) {
            return res.status(400).json({ message: "Thiếu thông tin người dùng cần bỏ chặn" });
        }

        await Block.findOneAndDelete({ blocker: userId, blocked: friendId });

        io.to(friendId).emit("friend:unblocked", { blockerId: userId, blockedId: friendId });
        io.to(userId).emit("friend:unblocked", { blockerId: userId, blockedId: friendId });

        return res.status(200).json({ message: "Đã bỏ chặn người dùng" });
    } catch (error) {
        console.error("Lỗi khi bỏ chặn người dùng", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const getBlockedUsers = async (req, res) => {
    try {
        const userId = req.user._id.toString();

        const [blocked, blockedBy] = await Promise.all([
            Block.find({ blocker: userId }).select("blocked").lean(),
            Block.find({ blocked: userId }).select("blocker").lean(),
        ]);

        return res.status(200).json({
            blocked: blocked.map((item) => item.blocked.toString()),
            blockedBy: blockedBy.map((item) => item.blocker.toString()),
        });
    } catch (error) {
        console.error("Lỗi khi lấy danh sách chặn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};