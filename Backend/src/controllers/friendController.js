import User from '../models/User.js';
import Friend from '../models/Friend.js';
import FriendRequest from '../models/FriendRequest.js';
import Block from '../models/Block.js';
import { io } from '../socket/index.js';
import { isObjectId } from '../utils/validate.js';

export const sendFriendRequest = async (req, res) => {
    try {
        const { to, message } = req.body;
        const from = req.user._id; // Lấy ID người gửi từ token đã xác thực

        if (!isObjectId(to) || from.toString() === to.toString()) {
            return res.status(400).json({ message: "Không thể gửi yêu cầu kết bạn cho chính mình" });
        }

        const userExists = await User.exists({ _id: to, status: "active" });
        if (!userExists) {
            return res.status(404).json({ message: "Người dùng không tồn tại" });
        }

        let userA = from.toString();
        let userB = to.toString();

        if (userA > userB) { // Đảm bảo userA luôn có ID nhỏ hơn userB để tránh trùng lặp trong việc lưu trữ bạn bè
            [userA, userB] = [userB, userA]; // Hoán đổi nếu userA có ID lớn hơn userB
        }

        // Kiểm tra xem đã là bạn bè hoặc đã có yêu cầu kết bạn nào giữa hai người chưa
        const [alreadyFriends, existingRequest, isBlocked] = await Promise.all([
            Friend.findOne({userA, userB}), // Kiểm tra nếu đã là bạn bè
            FriendRequest.findOne({ // Kiểm tra nếu đã có yêu cầu kết bạn nào giữa hai người
                $or: [ // Kiểm tra cả hai hướng của yêu cầu kết bạn
                    {from, to}, // Yêu cầu từ người gửi đến người nhận
                    {from: to, to: from} // Yêu cầu từ người nhận đến người gửi (trường hợp người nhận đã gửi yêu cầu trước đó)
                ]
             }),
             Block.exists({
                $or: [
                    { blocker: from, blocked: to },
                    { blocker: to, blocked: from },
                ],
             }),
        ]);

        if (isBlocked) {
            return res.status(403).json({ message: "Không thể gửi lời mời cho người đã chặn hoặc bị chặn" });
        }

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
        if (error?.code === 11000) {
            return res.status(409).json({ message: "Đã tồn tại yêu cầu kết bạn giữa hai người" });
        }
        console.error("Lỗi khi gửi yêu cầu kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const acceptFriendRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        // console.log("Request ID:", requestId);
        const userId = req.user._id; // Lấy ID người nhận từ token đã xác thực

        if (!isObjectId(requestId)) {
            return res.status(400).json({ message: "requestId không hợp lệ" });
        }

        const request = await FriendRequest.findById(requestId);

        if (!request) {
            return res.status(404).json({ message: "Yêu cầu kết bạn không tồn tại" });
        }

        if (request.to.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Bạn không có quyền chấp nhận yêu cầu này" });
        }

        const [userA, userB] = [request.from.toString(), request.to.toString()].sort();
        if (await Block.exists({
            $or: [
                { blocker: userA, blocked: userB },
                { blocker: userB, blocked: userA },
            ],
        })) {
            await FriendRequest.findByIdAndDelete(requestId);
            return res.status(403).json({ message: "Không thể kết bạn với người đã chặn hoặc bị chặn" });
        }
        const alreadyFriends = await Friend.exists({ userA, userB });
        if (alreadyFriends) {
            await FriendRequest.findByIdAndDelete(requestId);
            return res.status(200).json({ message: "Hai người đã là bạn bè" });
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
        const requestAcceptedBy = {
            _id: from?._id,
            displayName: from?.displayName,
            avatarUrl: from?.avatarUrl,
        };

        return res.status(200).json({
            message: "Yêu cầu kết bạn đã được chấp nhận",
            newFriend: requestAcceptedBy,
            requestAcceptedBy,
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

        if (!isObjectId(requestId)) {
            return res.status(400).json({ message: "requestId không hợp lệ" });
        }

        const request = await FriendRequest.findById(requestId);
        if(!request) {
            return res.status(404).json({ message: "Yêu cầu kết bạn không tồn tại" });
        }

        if(request.to.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Bạn không có quyền từ chối yêu cầu này" });
        }

        await FriendRequest.findByIdAndDelete(requestId);
        return res.status(200).json({ message: "Yêu cầu kết bạn đã được từ chối" });
    } catch (error) {
        console.error("Lỗi khi từ chối yêu cầu kết bạn", error);
        return res.status(500).json({ message: "Lỗi hệ thống" });
    }
};

export const cancelFriendRequest = async (req, res) => {
    try {
        const { requestId } = req.params;
        const userId = req.user._id; // Lấy ID người gửi từ token đã xác thực

        if (!isObjectId(requestId)) {
            return res.status(400).json({ message: "requestId không hợp lệ" });
        }

        const request = await FriendRequest.findById(requestId);
        if (!request) {
            return res.status(404).json({ message: "Yêu cầu kết bạn không tồn tại" });
        }

        if (request.from.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Bạn không có quyền hủy yêu cầu này" });
        }

        await FriendRequest.findByIdAndDelete(requestId);
        io.to(request.to.toString()).emit("cancel-friend-request", { requestId });
        return res.status(200).json({ message: "Yêu cầu kết bạn đã được hủy" });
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

        if (!isObjectId(friendId)) {
            return res.status(400).json({ message: "friendId không hợp lệ" });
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

        if (!isObjectId(friendId) || userId === friendId) {
            return res.status(400).json({ message: "Không thể chặn chính mình hoặc ID không hợp lệ" });
        }

        await Block.findOneAndUpdate(
            { blocker: userId, blocked: friendId },
            { blocker: userId, blocked: friendId },
            { upsert: true, returnDocument: "after" }
        );

        // Chặn thì xóa quan hệ bạn bè và lời mời đang dở giữa hai người.
        const [userA, userB] = [userId, friendId].sort();
        await Friend.deleteOne({ userA, userB });

        // Xóa luôn lời mời đang dở giữa hai người.
        await FriendRequest.deleteMany({
            $or: [
                { from: userId, to: friendId },
                { from: friendId, to: userId },
            ],
        });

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

        if (!isObjectId(friendId)) {
            return res.status(400).json({ message: "friendId không hợp lệ" });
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