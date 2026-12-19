import { io } from '../socket/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as friendService from '../services/friendService.js';

export const sendFriendRequest = asyncHandler(async (req, res) => {
    const { to, message } = req.body;
    const from = req.user._id;

    const { sent, receiver } = await friendService.sendFriendRequest({ from, to, message });

    io.to(to.toString()).emit("new-friend-request", receiver);
    return res.status(201).json({ message: "Yêu cầu kết bạn đã được gửi", sent });
});

export const acceptFriendRequest = asyncHandler(async (req, res) => {
    const { requestId } = req.params;
    const userId = req.user._id;

    const result = await friendService.acceptFriendRequest({ requestId, userId });

    if (result.alreadyFriends) {
        return res.status(200).json({ message: "Hai người đã là bạn bè" });
    }

    const { request, from, toUser } = result;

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
    const userId = req.user._id;

    await friendService.rejectFriendRequest({ requestId, userId });
    return res.status(200).json({ message: "Yêu cầu kết bạn đã được từ chối" });
});

export const cancelFriendRequest = asyncHandler(async (req, res) => {
    const { requestId } = req.params;
    const userId = req.user._id;

    const { request } = await friendService.cancelFriendRequest({ requestId, userId });

    io.to(request.to.toString()).emit("cancel-friend-request", { requestId });
    return res.status(200).json({ message: "Yêu cầu kết bạn đã được hủy" });
});

export const getFriendsList = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const { hasFriends, friends } = await friendService.getFriendsList(userId);

    if (!hasFriends) {
        return res.status(200).json({ friend: [], friends });
    }

    return res.status(200).json({ message: "Lấy danh sách bạn bè thành công", friends });
});

export const getFriendRequests = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { sent, received } = await friendService.getFriendRequests(userId);
    return res.status(200).json({ sent, received });
});

export const removeFriend = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();
    const { friendId } = req.params;

    await friendService.removeFriend({ userId, friendId });

    io.to(friendId).emit("friend:removed", { friendId: userId });
    io.to(userId).emit("friend:removed", { friendId });
    return res.status(200).json({ message: "Đã hủy kết bạn" });
});

export const blockUser = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();
    const { friendId } = req.params;

    await friendService.blockUser({ userId, friendId });

    io.to(friendId).emit("friend:blocked", { blockerId: userId, blockedId: friendId });
    io.to(userId).emit("friend:blocked", { blockerId: userId, blockedId: friendId });

    return res.status(200).json({ message: "Đã chặn người dùng" });
});

export const unblockUser = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();
    const { friendId } = req.params;

    await friendService.unblockUser({ userId, friendId });

    io.to(friendId).emit("friend:unblocked", { blockerId: userId, blockedId: friendId });
    io.to(userId).emit("friend:unblocked", { blockerId: userId, blockedId: friendId });

    return res.status(200).json({ message: "Đã bỏ chặn người dùng" });
});

export const getBlockedUsers = asyncHandler(async (req, res) => {
    const userId = req.user._id.toString();
    const result = await friendService.getBlockedUsers(userId);
    return res.status(200).json(result);
});
