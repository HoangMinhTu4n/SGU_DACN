// Friend service: gom truy vấn + mutation bạn bè khỏi controller.
// Không emit socket (controller lo IO). Không trả HTTP response.
import User from "../models/User.js";
import Friend from "../models/Friend.js";
import FriendRequest from "../models/FriendRequest.js";
import Block from "../models/Block.js";
import { isObjectId, pairKey } from "../utils/validate.js";
import { AppError } from "../libs/errors.js";

const PUBLIC_USER_FIELDS = "_id displayName avatarUrl username";

const pairFrom = (a, b) => pairKey(a, b).split(":");

export const sendFriendRequest = async ({ from, to, message }) => {
    if (!isObjectId(to) || from.toString() === to.toString()) {
        throw AppError.badRequest("Không thể gửi yêu cầu kết bạn cho chính mình");
    }

    const userExists = await User.exists({ _id: to, status: "active" });
    if (!userExists) {
        throw AppError.notFound("Người dùng không tồn tại");
    }

    const [userA, userB] = pairFrom(from, to);
    const requestKey = `${userA}:${userB}`;

    const [alreadyFriends, existingRequest, isBlocked] = await Promise.all([
        Friend.findOne({ userA, userB }),
        FriendRequest.findOne({ key: requestKey }),
        Block.exists({ $or: [{ blocker: from, blocked: to }, { blocker: to, blocked: from }] }),
    ]);

    if (isBlocked) throw AppError.forbidden("Không thể gửi lời mời cho người đã chặn hoặc bị chặn");
    if (alreadyFriends) throw AppError.badRequest("Hai người đã là bạn bè");
    if (existingRequest) throw AppError.badRequest("Đã tồn tại yêu cầu kết bạn giữa hai người");

    let request;
    try {
        request = await FriendRequest.create({ from, to, message, key: requestKey });
    } catch (error) {
        if (error?.code === 11000) throw AppError.conflict("Đã tồn tại yêu cầu kết bạn giữa hai người");
        throw error;
    }

    const [sent, receiver] = await Promise.all([
        FriendRequest.findById(request._id).populate("to", PUBLIC_USER_FIELDS).lean(),
        FriendRequest.findById(request._id).populate("from", PUBLIC_USER_FIELDS).lean(),
    ]);

    return { request, sent, receiver, to };
};

export const acceptFriendRequest = async ({ requestId, userId }) => {
    if (!isObjectId(requestId)) throw AppError.badRequest("requestId không hợp lệ");

    const request = await FriendRequest.findById(requestId);
    if (!request) throw AppError.notFound("Yêu cầu kết bạn không tồn tại");
    if (request.to.toString() !== userId.toString()) throw AppError.forbidden("Bạn không có quyền chấp nhận yêu cầu này");

    const [userA, userB] = pairFrom(request.from, request.to);
    if (await Block.exists({ $or: [{ blocker: userA, blocked: userB }, { blocker: userB, blocked: userA }] })) {
        await FriendRequest.findByIdAndDelete(requestId);
        throw AppError.forbidden("Không thể kết bạn với người đã chặn hoặc bị chặn");
    }
    if (await Friend.exists({ userA, userB })) {
        await FriendRequest.findByIdAndDelete(requestId);
        return { alreadyFriends: true, request };
    }

    await Friend.create({ userA: request.from, userB: request.to });
    await FriendRequest.findByIdAndDelete(requestId);

    const [from, toUser] = await Promise.all([
        User.findById(request.from).select(PUBLIC_USER_FIELDS).lean(),
        User.findById(request.to).select(PUBLIC_USER_FIELDS).lean(),
    ]);

    return { alreadyFriends: false, request, from, toUser };
};

export const rejectFriendRequest = async ({ requestId, userId }) => {
    if (!isObjectId(requestId)) throw AppError.badRequest("requestId không hợp lệ");
    const request = await FriendRequest.findById(requestId);
    if (!request) throw AppError.notFound("Yêu cầu kết bạn không tồn tại");
    if (request.to.toString() !== userId.toString()) throw AppError.forbidden("Bạn không có quyền từ chối yêu cầu này");
    await FriendRequest.findByIdAndDelete(requestId);
};

export const cancelFriendRequest = async ({ requestId, userId }) => {
    if (!isObjectId(requestId)) throw AppError.badRequest("requestId không hợp lệ");
    const request = await FriendRequest.findById(requestId);
    if (!request) throw AppError.notFound("Yêu cầu kết bạn không tồn tại");
    if (request.from.toString() !== userId.toString()) throw AppError.forbidden("Bạn không có quyền hủy yêu cầu này");
    await FriendRequest.findByIdAndDelete(requestId);
    return { request };
};

export const getFriendsList = async (userId) => {
    const friendship = await Friend.find({ $or: [{ userA: userId }, { userB: userId }] })
        .populate("userA", PUBLIC_USER_FIELDS)
        .populate("userB", PUBLIC_USER_FIELDS).lean();
    const friends = friendship.map((f) => f.userA._id.toString() === userId.toString() ? f.userB : f.userA);
    return { hasFriends: friendship.length > 0, friends };
};

export const getFriendRequests = async (userId) => {
    const [sent, received] = await Promise.all([
        FriendRequest.find({ from: userId }).populate("to", PUBLIC_USER_FIELDS),
        FriendRequest.find({ to: userId }).populate("from", PUBLIC_USER_FIELDS),
    ]);
    return { sent, received };
};

export const removeFriend = async ({ userId, friendId }) => {
    if (!isObjectId(friendId)) throw AppError.badRequest("friendId không hợp lệ");
    if (userId === friendId) throw AppError.badRequest("Không thể hủy kết bạn với chính mình");
    const [userA, userB] = userId < friendId ? [userId, friendId] : [friendId, userId];
    const removed = await Friend.findOneAndDelete({ userA, userB });
    if (!removed) throw AppError.notFound("Hai người không phải là bạn bè");
    return { friendId };
};

export const blockUser = async ({ userId, friendId }) => {
    if (!isObjectId(friendId) || userId === friendId) throw AppError.badRequest("Không thể chặn chính mình hoặc ID không hợp lệ");

    await Block.findOneAndUpdate(
        { blocker: userId, blocked: friendId },
        { blocker: userId, blocked: friendId },
        { upsert: true, returnDocument: "after" },
    );

    const [userA, userB] = [userId, friendId].sort();
    await Friend.deleteOne({ userA, userB });
    await FriendRequest.deleteMany({ $or: [{ from: userId, to: friendId }, { from: friendId, to: userId }] });
    return { friendId };
};

export const unblockUser = async ({ userId, friendId }) => {
    if (!isObjectId(friendId)) throw AppError.badRequest("friendId không hợp lệ");
    await Block.findOneAndDelete({ blocker: userId, blocked: friendId });
    return { friendId };
};

export const getBlockedUsers = async (userId) => {
    const [blocked, blockedBy] = await Promise.all([
        Block.find({ blocker: userId }).select("blocked").lean(),
        Block.find({ blocked: userId }).select("blocker").lean(),
    ]);
    return {
        blocked: blocked.map((item) => item.blocked.toString()),
        blockedBy: blockedBy.map((item) => item.blocker.toString()),
    };
};
