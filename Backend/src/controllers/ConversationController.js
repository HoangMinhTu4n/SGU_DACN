import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Participant from "../models/Participant.js";
import User from "../models/User.js";
import { io } from "../socket/index.js";
import { sanitizeConversationForUser } from "../utils/messageHelper.js";
import { getOrCreatePrivateConversation, privateConversationKey } from "../services/conversationService.js";
import { isObjectId, parseLimit } from "../utils/validate.js";
import { withMongoTransaction } from "../libs/transaction.js";

const PUBLIC_USER_FIELDS = "displayName avatarUrl bio username";

const parseCursor = (cursor) => {
    if (!cursor || typeof cursor !== "string") {
        return null;
    }

    const [datePart, id] = cursor.split("|");
    const date = new Date(datePart);
    if (Number.isNaN(date.getTime()) || !isObjectId(id)) {
        return null;
    }

    return { date, id };
};

const getActiveParticipants = async (conversationId) => {
    return Participant.find({ conversation: conversationId, deletedAt: null })
        .populate({ path: "user", select: PUBLIC_USER_FIELDS });
};

const buildConversationData = async (conversation) => {
    const participants = await getActiveParticipants(conversation._id);

    await conversation.populate([
        { path: "seenby", select: "displayName avatarUrl" },
        { path: "lastMessage.senderId", select: "displayName avatarUrl" },
    ]);

    return {
        ...conversation.toObject({ flattenMaps: true }),
        participants,
    };
};

const emitConversationToUser = (userId, event, payload) => {
    io.to(userId.toString()).emit(event, payload);
};

const emitConversationToMembers = async (conversationId, event, buildPayload) => {
    const members = await getActiveParticipants(conversationId);
    members.forEach((member) => {
        emitConversationToUser(member.user._id, event, buildPayload(member.user._id));
    });
};

export const createConversation = async (req, res) => {
    try {
        const { type, name, memberIds } = req.body;
        const userId = req.user._id;

        if (!["private", "group"].includes(type) || !Array.isArray(memberIds) || memberIds.length === 0) {
            return res.status(400).json({ message: "Tên nhóm và danh sách thành viên là bắt buộc!" });
        }

        if (type === "group" && !name) {
            return res.status(400).json({ message: "Tên nhóm là bắt buộc!" });
        }

        const normalizedMemberIds = [...new Set(memberIds.map((id) => id?.toString?.() ?? String(id)))];
        if (normalizedMemberIds.some((id) => !isObjectId(id) || id === userId.toString())) {
            return res.status(400).json({ message: "Danh sách thành viên chứa ID không hợp lệ" });
        }

        let conversation;
        const recipientIds = normalizedMemberIds;

        if (type === "private") {
            if (normalizedMemberIds.length !== 1) {
                return res.status(400).json({ message: "Cuộc hội thoại 1-1 cần đúng 1 thành viên" });
            }

            const key = privateConversationKey(userId, normalizedMemberIds[0]);
            const existed = Boolean(await Conversation.exists({ key }));
            conversation = await getOrCreatePrivateConversation(userId, normalizedMemberIds[0]);

            if (!existed) {
                const conversationData = await buildConversationData(conversation);
                emitConversationToUser(
                    normalizedMemberIds[0],
                    "new-group",
                    sanitizeConversationForUser(conversationData, normalizedMemberIds[0]),
                );
            }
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

            const conversationData = await buildConversationData(conversation);
            recipientIds.forEach((memberId) => {
                emitConversationToUser(
                    memberId,
                    "new-group",
                    sanitizeConversationForUser(conversationData, memberId),
                );
            });
        }

        const conversationData = await buildConversationData(conversation);
        return res.status(201).json({
            conversation: sanitizeConversationForUser(conversationData, userId),
        });
    } catch (error) {
        console.error("Lỗi khi tạo cuộc hội thoại", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const getConversations = async (req, res) => {
    try {
        const userId = req.user._id;

        const participantDocs = await Participant.find({ user: userId }).populate({
            path: "conversation",
            match: { deletedAt: null },
            populate: [
                { path: "lastMessage.senderId", select: "displayName avatarUrl" },
                { path: "seenby", select: "displayName avatarUrl" },
            ],
        });

        const conversationIds = participantDocs
            .map((doc) => doc.conversation?._id)
            .filter(Boolean);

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

        const formatted = participantDocs
            .filter((doc) => Boolean(doc.conversation) && !doc.conversation.deletedAt)
            .map((doc) => {
                const conversation = doc.conversation;
                const deletedAt = doc.deletedAt ? new Date(doc.deletedAt) : null;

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
            .filter(Boolean)
            .sort((a, b) => {
                const byLastMessage = new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0);
                return byLastMessage || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
            });

        return res.status(200).json({ conversations: formatted });
    } catch (error) {
        console.error("Lỗi khi lấy danh sách cuộc hội thoại", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const getMessages = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const userId = req.user._id;

        if (!isObjectId(conversationId)) {
            return res.status(400).json({ message: "conversationId không hợp lệ" });
        }

        const limit = parseLimit(req.query.limit, 50, { min: 1, max: 100 });
        const cursor = parseCursor(req.query.cursor);

        const participant = await Participant.findOne({ conversation: conversationId, user: userId })
            .select("deletedAt");

        if (!participant) {
            return res.status(403).json({ message: "Bạn không có quyền truy cập cuộc hội thoại" });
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
            nextCursor = `${nextMessage.createdAt.toISOString()}|${nextMessage._id.toString()}`;
            messages.pop();
        }

        messages = messages.reverse();
        return res.status(200).json({ messages, nextCursor });
    } catch (error) {
        console.error("Lỗi khi lấy tin nhắn", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const deleteConversationForMe = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const userId = req.user._id;

        if (!isObjectId(conversationId)) {
            return res.status(400).json({ message: "conversationId không hợp lệ" });
        }

        const participant = await Participant.findOne({ conversation: conversationId, user: userId });
        if (!participant) {
            return res.status(404).json({ message: "Cuộc hội thoại không tồn tại" });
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
            { returnDocument: "after" }
        );

        return res.status(200).json({ conversationId, deletedAt });
    } catch (error) {
        console.error("Lỗi khi xóa cuộc hội thoại", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const markAsSeen = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const userId = req.user._id.toString();

        if (!isObjectId(conversationId)) {
            return res.status(400).json({ message: "conversationId không hợp lệ" });
        }

        const isMember = await Participant.exists({
            conversation: conversationId,
            user: userId,
            deletedAt: null,
        });
        if (!isMember) {
            return res.status(403).json({ message: "Bạn không có quyền với cuộc hội thoại này" });
        }

        const conversation = await Conversation.findOne({ _id: conversationId, deletedAt: null }).lean();
        if (!conversation) {
            return res.status(404).json({ message: "Cuộc hội thoại không tồn tại" });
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
    } catch (error) {
        console.error("Lỗi khi đánh dấu tin nhắn đã xem", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const addGroupMembers = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { memberIds } = req.body;
        const userId = req.user._id;

        if (!isObjectId(conversationId) || !Array.isArray(memberIds) || memberIds.length === 0) {
            return res.status(400).json({ message: "Danh sách thành viên là bắt buộc" });
        }

        const uniqueMemberIds = [...new Set(memberIds.map((id) => id?.toString?.() ?? String(id)))];
        if (uniqueMemberIds.some((id) => !isObjectId(id) || id === userId.toString())) {
            return res.status(400).json({ message: "Danh sách thành viên chứa ID không hợp lệ" });
        }

        const conversation = await Conversation.findOne({ _id: conversationId, deletedAt: null });
        if (!conversation || conversation.type !== "group") {
            return res.status(404).json({ message: "Cuộc hội thoại nhóm không tồn tại" });
        }

        const requester = await Participant.findOne({
            conversation: conversationId,
            user: userId,
            deletedAt: null,
        });
        if (!requester) {
            return res.status(403).json({ message: "Bạn không phải là thành viên của nhóm" });
        }

        const isAdmin = requester.role === "admin" || conversation.group?.createdBy?.toString() === userId.toString();
        if (process.env.GROUP_ADMIN_ONLY === "true" && !isAdmin) {
            return res.status(403).json({ message: "Chỉ quản trị viên nhóm được thêm thành viên" });
        }

        const blocked = await Block.exists({
            $or: uniqueMemberIds.flatMap((id) => [
                { blocker: userId, blocked: id },
                { blocker: id, blocked: userId },
            ]),
        });
        if (blocked) {
            return res.status(403).json({ message: "Không thể thêm người đã chặn hoặc bị chặn vào nhóm" });
        }

        const existingUsers = await User.find({ _id: { $in: uniqueMemberIds }, status: "active" })
            .select("_id");
        if (existingUsers.length !== uniqueMemberIds.length) {
            return res.status(400).json({ message: "Có thành viên không tồn tại hoặc không hoạt động" });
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
    } catch (error) {
        console.error("Lỗi khi thêm thành viên vào nhóm", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const leaveGroup = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const userId = req.user._id;

        if (!isObjectId(conversationId)) {
            return res.status(400).json({ message: "conversationId không hợp lệ" });
        }

        const conversation = await Conversation.findOne({ _id: conversationId, deletedAt: null });
        if (!conversation || conversation.type !== "group") {
            return res.status(404).json({ message: "Cuộc hội thoại nhóm không tồn tại" });
        }

        const participant = await Participant.findOne({
            conversation: conversationId,
            user: userId,
            deletedAt: null,
        });
        if (!participant) {
            return res.status(403).json({ message: "Bạn không phải là thành viên của nhóm" });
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
    } catch (error) {
        console.error("Lỗi khi rời nhóm", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};
