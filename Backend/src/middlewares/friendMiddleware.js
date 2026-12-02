import Conversation from "../models/Conversation.js";
import Friend from "../models/Friend.js";
import Block from "../models/Block.js";
import Participant from "../models/Participant.js";
import { isObjectId } from "../utils/validate.js";
import { AppError } from "../libs/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const pair = (a, b) => (a < b ? [a, b] : [b, a]);

// Cấp phép nếu candidate là bạn của ít nhất một thành viên trong nhóm.
// KHÔNG được copy req.body.memberIds vào allowed — điều đó làm checkFriendship
// luôn pass và bypass hoàn toàn rule "chỉ thêm bạn bè vào nhóm".
export const setAllowedFriendIds = asyncHandler(async (req, _res, next) => {
    const conversationId = req.params.conversationId || req.body?.conversationId;
    req.allowedFriendIds = new Set();

    if (isObjectId(conversationId)) {
        const members = await Participant.find({
            conversation: conversationId,
            deletedAt: null,
        }).select("user").lean();

        const memberIds = members.map((member) => member.user.toString());
        if (memberIds.length > 0) {
            const friendships = await Friend.find({
                $or: [
                    { userA: { $in: memberIds } },
                    { userB: { $in: memberIds } },
                ],
            }).select("userA userB").lean();

            friendships.forEach((friendship) => {
                const userA = friendship.userA.toString();
                const userB = friendship.userB.toString();
                if (memberIds.includes(userA)) req.allowedFriendIds.add(userB);
                if (memberIds.includes(userB)) req.allowedFriendIds.add(userA);
            });
        }
    }

    return next();
});

export const checkFriendship = asyncHandler(async (req, _res, next) => {
    const me = req.user._id.toString();
    const rawReceiverId = req.body?.receiverId ?? null;
    const rawMemberIds = req.body?.memberIds ?? [];

    if (!rawReceiverId && (!Array.isArray(rawMemberIds) || rawMemberIds.length === 0)) {
        throw AppError.badRequest("Cần cung cấp receiverId hoặc memberIds");
    }

    if (rawReceiverId) {
        const receiverId = rawReceiverId.toString();
        if (!isObjectId(receiverId) || receiverId === me) {
            throw AppError.badRequest("receiverId không hợp lệ");
        }

        const [userA, userB] = pair(me, receiverId);
        const [isFriend, isBlocked] = await Promise.all([
            Friend.findOne({ userA, userB }),
            Block.findOne({
                $or: [
                    { blocker: me, blocked: receiverId },
                    { blocker: receiverId, blocked: me },
                ],
            }),
        ]);

        if (isBlocked) {
            throw AppError.forbidden("Không thể nhắn tin cho người này");
        }

        if (!isFriend) {
            throw AppError.forbidden("Bạn chỉ có thể gửi tin nhắn cho bạn bè");
        }

        return next();
    }

    if (!Array.isArray(rawMemberIds)) {
        throw AppError.badRequest("memberIds phải là mảng");
    }

    const memberIds = [...new Set(rawMemberIds.map((id) => id?.toString?.() ?? String(id)))];
    if (memberIds.some((id) => !isObjectId(id) || id === me)) {
        throw AppError.badRequest("Danh sách thành viên chứa ID không hợp lệ");
    }

    // Chat nhóm: mọi người được thêm phải là bạn bè của người gửi.
    const friendChecks = await Promise.all(memberIds.map(async (memberId) => {
        const [userA, userB] = pair(me, memberId);
        return Boolean(await Friend.exists({ userA, userB }));
    }));

    const allowed = req.allowedFriendIds;
    const notFriendCount = friendChecks.filter((isFriend, index) =>
        !isFriend && (!allowed || !allowed.has(memberIds[index]))).length;
    if (notFriendCount > 0) {
        throw AppError.forbidden(`Bạn chỉ có thể thêm bạn bè vào nhóm (${notFriendCount} thành viên không hợp lệ)`);
    }

    return next();
});

export const checkGroupMembership = asyncHandler(async (req, _res, next) => {
    const { conversationId } = req.body;
    if (!isObjectId(conversationId)) {
        throw AppError.badRequest("conversationId không hợp lệ");
    }

    const userId = req.user._id;

    const userInGroup = await Participant.findOne({
        conversation: conversationId,
        user: userId,
        deletedAt: null,
    }).populate("conversation");

    if (!userInGroup || userInGroup.conversation?.type !== "group" || userInGroup.conversation.deletedAt) {
        throw AppError.forbidden("Bạn chỉ có thể gửi tin nhắn trong nhóm mà bạn còn tham gia");
    }

    const members = await Participant.find({ conversation: conversationId, deletedAt: null })
        .populate("user", "displayName avatarUrl");

    req.conversation = userInGroup.conversation;
    req.members = members;
    return next();
});
