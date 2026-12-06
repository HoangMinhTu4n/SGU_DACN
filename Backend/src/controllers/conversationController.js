import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Participant from "../models/Participant.js";
import User from "../models/User.js";
import Block from "../models/Block.js";
import ConversationMember from "../models/ConversationMember.js";
import { io } from "../libs/runtime.js";
import { sanitizeConversationForUser } from "../utils/messageHelper.js";
import {
    getOrCreatePrivateConversation,
    privateConversationKey,
    getActiveParticipants,
    buildConversationData,
} from "../services/conversationService.js";
import { isObjectId, parseLimit, parseCursor, buildCursor } from "../utils/validate.js";
import { withMongoTransaction } from "../libs/transaction.js";
import { config } from "../config/index.js";
import { AppError } from "../libs/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const PUBLIC_USER_FIELDS = "displayName avatarUrl bio username";

const emitConversationToUser = (userId, event, payload) => {
    io.to(userId.toString()).emit(event, payload);
};

const emitConversationToMembers = async (conversationId, event, buildPayload) => {
    const members = await getActiveParticipants(conversationId);
    members.forEach((member) => {
        emitConversationToUser(member.user._id, event, buildPayload(member.user._id));
    });
};

const normalizeMemberIds = (memberIds, userId) => {
    const normalized = [...new Set(memberIds.map((id) => id?.toString?.() ?? String(id)))];
    if (normalized.some((id) => !isObjectId(id) || id === userId.toString())) {
        throw AppError.badRequest("Danh sách thành viên chứa ID không hợp lệ");
    }
    return normalized;
};

export const createConversation = asyncHandler(async (req, res) => {
    const { type, name, memberIds } = req.body;
    const userId = req.user._id;

    if (!["private", "group"].includes(type) || !Array.isArray(memberIds) || memberIds.length === 0) {
        throw AppError.badRequest("Tên nhóm và danh sách thành viên là bắt buộc!");
    }

    if (type === "group" && !name) {
        throw AppError.badRequest("Tên nhóm là bắt buộc!");
    }

    const normalizedMemberIds = normalizeMemberIds(memberIds, userId);

    let conversation;

    if (type === "private") {
        if (normalizedMemberIds.length !== 1) {
            throw AppError.badRequest("Cuộc hội thoại 1-1 cần đúng 1 thành viên");
        }

        const key = privateConversationKey(userId, normalizedMemberIds[0]);
        const existed = Boolean(await Conversation.exists({ key }));
        conversation = await getOrCreatePrivateConversation(userId, normalizedMemberIds[0]);
        // chỉ tạo group event khi thực sự tạo mới
        conversation._emitPrivateCreated = !existed;
    } else {
        await withMongoTransaction(async (session) => {
            const options = session ? { session } : {};
            const created = await Conversation.create([{
                type: "group",
                group: { name: String(name).trim(), createdBy: userId },
                lastMessageAt: new Date(),
            }], options);

            conversation = created[0];

            try {
                await Participant.insertMany([
                    { user: userId, conversation: conversation._id },
                    ...normalizedMemberIds.map((memberId) => ({
                        user: memberId,
                        conversation: conversation._id,
                    })),
                ], options);
            } catch (error) {
                // Rollback khi insert participant thất bại (tránh conversation mồ côi).
                await Conversation.deleteOne({ _id: conversation._id }, options);
                throw error;
            }
        });
    }

    // Build MỘT lần, dùng cho emit + response (không gọi trùng).
    const conversationData = await buildConversationData(conversation);

    if (type === "private") {
        if (conversation._emitPrivateCreated) {
            emitConversationToUser(
                normalizedMemberIds[0],
                "new-group",
                sanitizeConversationForUser(conversationData, normalizedMemberIds[0]),
            );
        }
    } else {
        normalizedMemberIds.forEach((memberId) => {
            emitConversationToUser(
                memberId,
                "new-group",
                sanitizeConversationForUser(conversationData, memberId),
            );
        });
    }

    return res.status(201).json({
        conversation: sanitizeConversationForUser(conversationData, userId),
    });
});

export const getConversations = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const participantDocs = await Participant.find({ user: userId })
        .select("conversation deletedAt");
    const conversationIds = participantDocs
        .map((doc) => doc.conversation)
        .filter(Boolean);

    // B2.3: sort ở DB thay vì sort JS trên toàn bộ kết quả.
    const conversations = conversationIds.length > 0
        ? await Conversation.find({ _id: { $in: conversationIds }, deletedAt: null })
            .sort({ lastMessageAt: -1, createdAt: -1, _id: -1 })
            .populate([
                { path: "lastMessage.senderId", select: "displayName avatarUrl" },
                { path: "seenby", select: "displayName avatarUrl" },
            ])
        : [];

    const participantsByConversation = new Map();
    if (conversationIds.length > 0) {
        const participants = await Participant.find({
            conversation: { $in: conversationIds },
            deletedAt: null,
        }).populate({ path: "user", select: PUBLIC_USER_FIELDS });

        participants.forEach((participant) => {
            const key = participant.conversation.toString();
            if (!participantsByConversation.has(key)) {
                participantsByConversation.set(key, []);
            }
            participantsByConversation.get(key).push(participant);
        });
    }

    const deletedByConversation = new Map();
    participantDocs.forEach((doc) => {
        if (doc.deletedAt) {
            deletedByConversation.set(doc.conversation.toString(), new Date(doc.deletedAt));
        }
    });

    const formatted = conversations
        .map((conversation) => {
            const deletedAt = deletedByConversation.get(conversation._id.toString());
            if (
                deletedAt &&
                (!conversation.lastMessageAt || new Date(conversation.lastMessageAt) <= deletedAt)
            ) {
                return null;
            }

            const key = conversation._id.toString();
            const convObj = {
                ...conversation.toObject({ flattenMaps: true }),
                participants: participantsByConversation.get(key) || [],
            };

            return sanitizeConversationForUser(convObj, userId);
        })
        .filter(Boolean);

    // B2.3 backward-compatible pagination: mặc định KHÔNG paginate (trả tất cả,
    // không phá contract hiện tại). Có `limit`+`cursor` thì paginate + `nextCursor`.
    const limit = req.query.limit === undefined ? null : parseLimit(req.query.limit, 20, { min: 1, max: 100 });
    const cursor = parseCursor(req.query.cursor);
    let results = formatted;
    let nextCursor = null;

    if (cursor) {
        const cursorKey = cursor.date.getTime();
        const cursorId = cursor.id;
        results = results.filter((item) => {
            const itemDate = new Date(item.lastMessageAt || item.createdAt || 0).getTime();
            return itemDate < cursorKey
                || (itemDate === cursorKey && item._id.toString() < cursorId);
        });
    }

    if (limit !== null) {
        const sliced = results.slice(0, limit + 1);
        if (sliced.length > limit) {
            const last = sliced[limit - 1];
            nextCursor = `${new Date(last.lastMessageAt || last.createdAt || 0).toISOString()}|${last._id.toString()}`;
            results = sliced.slice(0, limit);
        } else {
            results = sliced;
        }
    }

    // B2.5 dual-read: ưu tiên ConversationMember, fallback về Conversation map cũ.
    if (results.length > 0) {
        const memberRows = await ConversationMember.find({
            user: userId,
            conversation: { $in: results.map((item) => item._id.toString()) },
        }).select("conversation unreadCount lastReadAt").lean();

        if (memberRows.length > 0) {
            const memberByConversation = new Map(
                memberRows.map((member) => [member.conversation.toString(), member]),
            );
            results = results.map((item) => {
                const member = memberByConversation.get(item._id.toString());
                if (!member) return item;
                return {
                    ...item,
                    unreadCount: { [userId.toString()]: member.unreadCount || 0 },
                    lastReadAt: member.lastReadAt || null,
                };
            });
        }
    }

    return res.status(200).json({ conversations: results, nextCursor });
});

export const getMessages = asyncHandler(async (req, res) => {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(conversationId)) {
        throw AppError.badRequest("conversationId không hợp lệ");
    }

    const limit = parseLimit(req.query.limit, 50, { min: 1, max: 100 });
    const cursor = parseCursor(req.query.cursor);

    const participant = await Participant.findOne({ conversation: conversationId, user: userId })
        .select("deletedAt");

    if (!participant) {
        throw AppError.forbidden("Bạn không có quyền truy cập cuộc hội thoại");
    }

    const query = { conversationId };

    if (participant.deletedAt) {
        query.createdAt = { $gt: new Date(participant.deletedAt) };
    }

    if (cursor) {
        // Cursor compound: không bỏ sót tin có cùng createdAt.
        query.$or = [
            { createdAt: { $lt: cursor.date } },
            { createdAt: cursor.date, _id: { $lt: cursor.id } },
        ];
    }

    let messages = await Message.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit + 1);

    let nextCursor = null;
    if (messages.length > limit) {
        const nextMessage = messages[messages.length - 1];
        nextCursor = buildCursor(nextMessage);
        messages.pop();
    }

    messages = messages.reverse();
    return res.status(200).json({ messages, nextCursor });
});

export const deleteConversationForMe = asyncHandler(async (req, res) => {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(conversationId)) {
        throw AppError.badRequest("conversationId không hợp lệ");
    }

    const participant = await Participant.findOne({ conversation: conversationId, user: userId });
    if (!participant) {
        throw AppError.notFound("Cuộc hội thoại không tồn tại");
    }

    const deletedAt = new Date();
    participant.deletedAt = deletedAt;
    await participant.save();

    await Conversation.findByIdAndUpdate(
        conversationId,
        {
            $pull: { seenby: userId },
            $set: { [`unreadCount.${userId}`]: 0 },
        },
        { returnDocument: "after" },
    );
    await ConversationMember.updateOne(
        { conversation: conversationId, user: userId },
        {
            $set: { unreadCount: 0 },
            $setOnInsert: { conversation: conversationId, user: userId },
        },
        { upsert: true },
    );

    return res.status(200).json({ conversationId, deletedAt });
});

export const markAsSeen = asyncHandler(async (req, res) => {
    const { conversationId } = req.params;
    const userId = req.user._id.toString();

    if (!isObjectId(conversationId)) {
        throw AppError.badRequest("conversationId không hợp lệ");
    }

    const isMember = await Participant.exists({
        conversation: conversationId,
        user: userId,
        deletedAt: null,
    });
    if (!isMember) {
        throw AppError.forbidden("Bạn không có quyền với cuộc hội thoại này");
    }

    const conversation = await Conversation.findOne({ _id: conversationId, deletedAt: null }).lean();
    if (!conversation) {
        throw AppError.notFound("Cuộc hội thoại không tồn tại");
    }

    const last = conversation.lastMessage;
    if (!last) {
        return res.status(200).json({ message: "Không có tin nhắn nào để đánh dấu đã xem" });
    }

    if (last.senderId?.toString() === userId) {
        return res.status(200).json({ message: "Bạn không thể đánh dấu tin nhắn của chính mình là đã xem" });
    }

    const updated = await Conversation.findByIdAndUpdate(conversationId, {
        $addToSet: { seenby: userId },
        $set: { [`unreadCount.${userId}`]: 0 },
    }, { returnDocument: "after" });
    await ConversationMember.updateOne(
        { conversation: conversationId, user: userId },
        {
            $set: { unreadCount: 0, lastReadAt: new Date() },
            $setOnInsert: { conversation: conversationId, user: userId },
        },
        { upsert: true },
    );

    const lastMessage = {
        _id: updated?.lastMessage?._id,
        content: updated?.lastMessage?.content,
        createdAt: updated?.lastMessage?.createdAt,
        senderId: updated?.lastMessage?.senderId,
    };

    // Chỉ thông báo cho người gửi tin cuối cùng, kèm unreadCount của chính họ.
    if (last.senderId) {
        emitConversationToUser(last.senderId, "read-message", {
            conversation: sanitizeConversationForUser(updated, last.senderId),
            lastMessage,
        });
    }

    return res.status(200).json({
        message: "Đã đánh dấu tin nhắn là đã xem",
        seenby: updated?.seenby || [],
        myUnreadCount: updated?.unreadCount?.get?.(userId) ?? updated?.unreadCount?.[userId] ?? 0,
    });
});

export const addGroupMembers = asyncHandler(async (req, res) => {
    const { conversationId } = req.params;
    const { memberIds } = req.body;
    const userId = req.user._id;

    if (!isObjectId(conversationId) || !Array.isArray(memberIds) || memberIds.length === 0) {
        throw AppError.badRequest("Danh sách thành viên là bắt buộc");
    }

    const uniqueMemberIds = normalizeMemberIds(memberIds, userId);

    const conversation = await Conversation.findOne({ _id: conversationId, deletedAt: null });
    if (!conversation || conversation.type !== "group") {
        throw AppError.notFound("Cuộc hội thoại nhóm không tồn tại");
    }

    const requester = await Participant.findOne({
        conversation: conversationId,
        user: userId,
        deletedAt: null,
    });
    if (!requester) {
        throw AppError.forbidden("Bạn không phải là thành viên của nhóm");
    }

    const isAdmin = requester.role === "admin" || conversation.group?.createdBy?.toString() === userId.toString();
    if (config.groupAdminOnly && !isAdmin) {
        throw AppError.forbidden("Chỉ quản trị viên nhóm được thêm thành viên");
    }

    const blocked = await Block.exists({
        $or: uniqueMemberIds.flatMap((id) => [
            { blocker: userId, blocked: id },
            { blocker: id, blocked: userId },
        ]),
    });
    if (blocked) {
        throw AppError.forbidden("Không thể thêm người đã chặn hoặc bị chặn vào nhóm");
    }

    const existingUsers = await User.find({ _id: { $in: uniqueMemberIds }, status: "active" })
        .select("_id");
    if (existingUsers.length !== uniqueMemberIds.length) {
        throw AppError.badRequest("Có thành viên không tồn tại hoặc không hoạt động");
    }

    const existingParticipants = await Participant.find({
        conversation: conversationId,
        user: { $in: uniqueMemberIds },
    }).select("user");
    const existingIds = new Set(existingParticipants.map((item) => item.user.toString()));
    const newMemberIds = uniqueMemberIds.filter((id) => !existingIds.has(id));

    if (newMemberIds.length > 0) {
        await Participant.insertMany(newMemberIds.map((memberId) => ({
            user: memberId,
            conversation: conversationId,
        })));
    }

    // Kích hoạt lại thành viên từng xóa mềm (bao gồm cả người trong existingIds).
    await Participant.updateMany(
        { conversation: conversationId, user: { $in: uniqueMemberIds } },
        { $set: { deletedAt: null } },
    );

    const conversationData = await buildConversationData(conversation);
    newMemberIds.forEach((memberId) => {
        emitConversationToUser(
            memberId,
            "new-group",
            sanitizeConversationForUser(conversationData, memberId),
        );
    });

    await emitConversationToMembers(conversationId, "group-members-updated", (memberId) =>
        sanitizeConversationForUser(conversationData, memberId));

    return res.status(200).json({
        message: newMemberIds.length > 0 ? "Đã thêm thành viên vào nhóm" : "Không có thành viên mới",
        conversation: sanitizeConversationForUser(conversationData, userId),
        addedMemberIds: newMemberIds,
    });
});

export const leaveGroup = asyncHandler(async (req, res) => {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(conversationId)) {
        throw AppError.badRequest("conversationId không hợp lệ");
    }

    const conversation = await Conversation.findOne({ _id: conversationId, deletedAt: null });
    if (!conversation || conversation.type !== "group") {
        throw AppError.notFound("Cuộc hội thoại nhóm không tồn tại");
    }

    const participant = await Participant.findOne({
        conversation: conversationId,
        user: userId,
        deletedAt: null,
    });
    if (!participant) {
        throw AppError.forbidden("Bạn không phải là thành viên của nhóm");
    }

    await Participant.deleteOne({ _id: participant._id });
    const remaining = await Participant.find({
        conversation: conversationId,
        deletedAt: null,
    });

    if (remaining.length <= 1) {
        const deletedAt = new Date();
        await Conversation.findByIdAndUpdate(conversationId, { $set: { deletedAt } });
        await Participant.updateMany({ conversation: conversationId }, { $set: { deletedAt } });

        io.to(conversationId).emit("group-deleted", { conversationId });
        remaining.forEach((item) => {
            emitConversationToUser(item.user, "group-deleted", { conversationId });
        });
        emitConversationToUser(userId, "group-left", { conversationId });

        // Giữ lại message để phục vụ audit/khôi phục thay vì xóa cứng.
        return res.status(200).json({
            message: "Nhóm đã bị giải tán",
            deleted: true,
            conversationId,
        });
    }

    const updates = {
        $pull: { seenby: userId },
        $unset: { [`unreadCount.${userId}`]: "" },
    };

    if (conversation.group?.createdBy?.toString() === userId.toString()) {
        const nextOwner = [...remaining].sort(
            (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
        )[0];

        if (nextOwner) {
            updates.$set = { "group.createdBy": nextOwner.user };
            await Participant.updateOne(
                { _id: nextOwner._id },
                { $set: { role: "admin" } },
            );
        }
    }

    const updatedConversation = await Conversation.findByIdAndUpdate(conversationId, updates, { returnDocument: "after" });
    const conversationData = await buildConversationData(updatedConversation);

    await emitConversationToMembers(conversationId, "group-members-updated", (memberId) =>
        sanitizeConversationForUser(conversationData, memberId));
    emitConversationToUser(userId, "group-left", { conversationId });

    return res.status(200).json({
        message: "Đã rời nhóm",
        conversationId,
        deleted: false,
    });
});
