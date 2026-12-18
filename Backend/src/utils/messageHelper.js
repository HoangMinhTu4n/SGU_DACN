import Participant from "../models/Participant.js";
import Conversation from "../models/Conversation.js";
import ConversationMember from "../models/ConversationMember.js";
import { logger } from "../libs/logger.js";

const participantUserId = (participant) => (
    participant.user?._id ?? participant.user ?? participant.userId
)?.toString();

// B2.5:ConversationMember là nguồn đọc duy nhất cho unreadCount/lastReadAt.
const readMemberState = async (conversationId, userId) => {
    if (!conversationId) {
        return { unreadCount: 0, lastReadAt: null };
    }
    const member = await ConversationMember.findOne({
        conversation: conversationId,
        user: userId,
    }).select("unreadCount lastReadAt").lean();
    return {
        unreadCount: member?.unreadCount || 0,
        lastReadAt: member?.lastReadAt || null,
    };
};

// lastMessage vẫn nằm ở Conversation; state per-user nằm ở ConversationMember.
// Mỗi update là atomic; không transaction (chạy được Atlas M0).
export const persistMessageToConversation = async (conversation, message, senderId, participants) => {
    const senderKey = senderId.toString();

    await Conversation.updateOne({ _id: conversation._id }, {
        $set: {
            seenby: [],
            lastMessageAt: message.createdAt,
            lastMessage: {
                _id: message._id,
                content: message.content,
                senderId,
                createdAt: message.createdAt,
            },
        },
    });

    try {
        const ops = participants
            .map((participant) => participantUserId(participant))
            .filter(Boolean)
            .map((id) => ({
                updateOne: {
                    filter: { conversation: conversation._id, user: id },
                    update: {
                        $inc: { unreadCount: id === senderKey ? 0 : 1 },
                        $setOnInsert: { conversation: conversation._id, user: id },
                        ...(id === senderKey ? { $set: { lastReadAt: message.createdAt } } : {}),
                    },
                    upsert: true,
                },
            }));
        if (ops.length > 0) {
            await ConversationMember.bulkWrite(ops, { ordered: false });
        }
    } catch (error) {
        logger.error("Ghi ConversationMember thất bại:", error);
    }

    return Conversation.findById(conversation._id);
};

// Mỗi user chỉ nhận unreadCount của chính mình, không nhận map của cả room.
export const emitNewMessage = async (io, conversation, message, recipientUserIds = []) => {
    const participants = await Participant.find({ conversation: conversation._id, deletedAt: null })
        .populate({ path: "user", select: "displayName avatarUrl username" });
    const conversationPayload = {
        type: conversation.type,
        group: conversation.group,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        seenby: [],
        participants,
        _id: conversation._id,
        lastMessage: conversation.lastMessage,
        lastMessageAt: conversation.lastMessageAt,
    };

    const ids = recipientUserIds.map((userId) => userId.toString());
    const rows = ids.length > 0
        ? await ConversationMember.find({
            conversation: conversation._id,
            user: { $in: ids },
        }).select("user unreadCount").lean()
        : [];
    const countByUser = new Map(rows.map((row) => [row.user.toString(), row.unreadCount || 0]));

    ids.forEach((id) => {
        io.to(id).emit("new-message", {
            message,
            conversation: conversationPayload,
            unreadCount: { [id]: countByUser.get(id) || 0 },
        });
    });
};

// Giữ nguyên shape Record<userId, number> cho frontend, nhưng chỉ chứa key của user hiện tại.
export const sanitizeConversationForUser = async (conversation, userId) => {
    const data = conversation?.toObject
        ? conversation.toObject({ flattenMaps: true })
        : { ...conversation };
    const id = userId.toString();
    const { unreadCount, lastReadAt } = await readMemberState(data._id, userId);

    return {
        ...data,
        unreadCount: { [id]: unreadCount },
        lastReadAt,
    };
};
