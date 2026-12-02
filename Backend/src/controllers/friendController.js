import User from '../models/User.js';
import Friend from '../models/Friend.js';
import FriendRequest from '../models/FriendRequest.js';
import Block from '../models/Block.js';
import { io } from '../socket/index.js';
import { isObjectId, pairKey } from '../utils/validate.js';
import { AppError } from '../libs/errors.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const PUBLIC_USER_FIELDS = '_id displayName avatarUrl username';

export const sendFriendRequest = asyncHandler(async (req, res) => {
    const { to, message } = req.body;
    const from = req.user._id; // Lấy ID người gửi từ token đã xác thực

    if (!isObjectId(to) || from.toString() === to.toString()) {
        throw AppError.badRequest("Không thể gửi yêu cầu kết bạn cho chính mình");
    }

    const userExists = await User.exists({ _id: to, status: "active" });
    if (!userExists) {
        throw AppError.notFound("Người dùng không tồn tại");
    }

    const [userA, userB] = pairKey(from, to).split(":");
    const requestKey = `${userA}:${userB}`;

    // Kiểm tra xem đã là bạn bè hoặc đã có yêu cầu kết bạn nào giữa hai người chưa.
    // Dùng key min:max để chặn cả hai chiều, kể cả khi hai request chạy đồng thời.
    const [alreadyFriends, existingRequest, isBlocked] = await Promise.all([
        Friend.findOne({ userA, userB }),
        FriendRequest.findOne({ key: requestKey }),
        Block.exists({
            $or: [
                { blocker: from, blocked: to },
                { blocker: to, blocked: from },
            ],
        }),
    ]);

    if (isBlocked) {
        throw AppError.forbidden("Không thể gửi lời mời cho người đã chặn hoặc bị chặn");
    }

    if (alreadyFriends) {
        throw AppError.badRequest("Hai người đã là bạn bè");
    }

    if (existingRequest) {
        throw AppError.badRequest("Đã tồn tại yêu cầu kết bạn giữa hai người");
    }

    let request;
    try {
        request = await FriendRequest.create({ from, to, message, key: requestKey });
    } catch (error) {
        if (error?.code === 11000) {
            throw AppError.conflict("Đã tồn tại yêu cầu kết bạn giữa hai người");
        }
        throw error;
    }

    // Lấy theo _id vừa tạo: user có thể đã có nhiều request khác trong DB.
    const [sent, receiver] = await Promise.all([
        FriendRequest.findById(request._id).populate("to", PUBLIC_USER_FIELDS).lean(),
        FriendRequest.findById(request._id).populate("from", PUBLIC_USER_FIELDS).lean(),
    ]);
    io.to(to.toString()).emit("new-friend-request", receiver);
    return res.status(201).json({ message: "Yêu cầu kết bạn đã được gửi", sent });
});

export const acceptFriendRequest = asyncHandler(async (req, res) => {
    const { requestId } = req.params;
    const userId = req.user._id; // Lấy ID người nhận từ token đã xác thực

    if (!isObjectId(requestId)) {
        throw AppError.badRequest("requestId không hợp lệ");
    }

    const request = await FriendRequest.findById(requestId);

    if (!request) {
        throw AppError.notFound("Yêu cầu kết bạn không tồn tại");
    }

    if (request.to.toString() !== userId.toString()) {
        throw AppError.forbidden("Bạn không có quyền chấp nhận yêu cầu này");
    }

    const [userA, userB] = pairKey(request.from, request.to).split(":");
    if (await Block.exists({
        $or: [
            { blocker: userA, blocked: userB },
            { blocker: userB, blocked: userA },
        ],
    })) {
        await FriendRequest.findByIdAndDelete(requestId);
        throw AppError.forbidden("Không thể kết bạn với người đã chặn hoặc bị chặn");
    }
    const alreadyFriends = await Friend.exists({ userA, userB });
    if (alreadyFriends) {
        await FriendRequest.findByIdAndDelete(requestId);
        return res.status(200).json({ message: "Hai người đã là bạn bè" });
    }

    await Friend.create({ userA: request.from, userB: request.to });

    await FriendRequest.findByIdAndDelete(requestId);

    const [from, toUser] = await Promise.all([
        User.findById(request.from).select(PUBLIC_USER_FIELDS).lean(),
        User.findById(request.to).select(PUBLIC_USER_FIELDS).lean(),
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
});

export const rejectFriendRequest = asyncHandler(async (req, res) => {
    const { requestId } = req.params;
    const userId = req.user._id; // Lấy ID người nhận từ token đã xác thực

    if (!isObjectId(requestId)) {
        throw AppError.badRequest("requestId không hợp lệ");
    }

    const request = await FriendRequest.findById(requestId);
    if (!request) {
        throw AppError.notFound("Yêu cầu kết bạn không tồn tại");
    }

    if (request.to.toString() !== userId.toString()) {
        throw AppError.forbidden("Bạn không có quyền từ chối yêu cầu này");
    }

    await FriendRequest.findByIdAndDelete(requestId);
    return res.status(200).json({ message: "Yêu cầu kết bạn đã được từ chối" });
});

export const cancelFriendRequest = asyncHandler(async (req, res) => {
    const { requestId } = req.params;
    const userId = req.user._id; // Lấy ID người gửi từ token đã xác thực

    if (!isObjectId(requestId)) {
        throw AppError.badRequest("requestId không hợp lệ");
    }

    const request = await FriendRequest.findById(requestId);
    if (!request) {
        throw AppError.notFound("Yêu cầu kết bạn không tồn tại");
    }

    if (request.from.toString() !== userId.toString()) {
        throw AppError.forbidden("Bạn không có quyền hủy yêu cầu này");
    }

    await FriendRequest.findByIdAndDelete(requestId);
    io.to(request.to.toString()).emit("cancel-friend-request", { requestId });
    return res.status(200).json({ message: "Yêu cầu kết bạn đã được hủy" });
});

export const getFriendsList = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const friendship = await Friend.find({
        $or: [
            { userA: userId },
            { userB: userId },
        ],
    }).populate("userA", PUBLIC_USER_FIELDS)
        .populate("userB", PUBLIC_USER_FIELDS).lean();

    if (!friendship.length) {
        return res.status(200).json({ friend: [] });
    }

    const friends = friendship.map((f) => f.userA._id.toString() === userId.toString() ? f.userB : f.userA);

    return res.status(200).json({ message: "Lấy danh sách bạn bè thành công", friends });
});

export const getFriendRequests = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const [sent, received] = await Promise.all([
        FriendRequest.find({ from: userId }).populate("to", PUBLIC_USER_FIELDS),
        FriendRequest.find({ to: userId }).populate("from", PUBLIC_USER_FIELDS),
    ]);

    return res.status(200).json({ sent, received });
});

export const removeFriend = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();
    const { friendId } = req.params;

    if (!isObjectId(friendId)) {
        throw AppError.badRequest("friendId không hợp lệ");
    }

    if (userId === friendId) {
        throw AppError.badRequest("Không thể hủy kết bạn với chính mình");
    }

    const [userA, userB] = userId < friendId ? [userId, friendId] : [friendId, userId];

    const removed = await Friend.findOneAndDelete({ userA, userB });

    if (!removed) {
        throw AppError.notFound("Hai người không phải là bạn bè");
    }
    io.to(friendId).emit("friend:removed", { friendId: userId });
    io.to(userId).emit("friend:removed", { friendId });
    return res.status(200).json({ message: "Đã hủy kết bạn" });
});

export const blockUser = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();
    const { friendId } = req.params;

    if (!isObjectId(friendId) || userId === friendId) {
        throw AppError.badRequest("Không thể chặn chính mình hoặc ID không hợp lệ");
    }

    await Block.findOneAndUpdate(
        { blocker: userId, blocked: friendId },
        { blocker: userId, blocked: friendId },
        { upsert: true, returnDocument: "after" },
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
});

export const unblockUser = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();
    const { friendId } = req.params;

    if (!isObjectId(friendId)) {
        throw AppError.badRequest("friendId không hợp lệ");
    }

    await Block.findOneAndDelete({ blocker: userId, blocked: friendId });

    io.to(friendId).emit("friend:unblocked", { blockerId: userId, blockedId: friendId });
    io.to(userId).emit("friend:unblocked", { blockerId: userId, blockedId: friendId });

    return res.status(200).json({ message: "Đã bỏ chặn người dùng" });
});

export const getBlockedUsers = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();

    const [blocked, blockedBy] = await Promise.all([
        Block.find({ blocker: userId }).select("blocked").lean(),
        Block.find({ blocked: userId }).select("blocker").lean(),
    ]);

    return res.status(200).json({
        blocked: blocked.map((item) => item.blocked.toString()),
        blockedBy: blockedBy.map((item) => item.blocker.toString()),
    });
});
