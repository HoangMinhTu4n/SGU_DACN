import Conversation from "../models/Conversation.js";
import ConversationMember from "../models/ConversationMember.js";
import { logger } from "../libs/logger.js";

const readUnreadCount = (unreadCount, userId) => {
    if (!unreadCount) {
        return 0;
    }

    if (typeof unreadCount.get === "function") {
        return Number(unreadCount.get(userId) || 0);
    }

    return Number(unreadCount[userId] || 0);
};

const participantUserId = (participant) => (
    participant.user?._id ?? participant.user ?? participant.userId
)?.toString();

// Đồng bộ lastMessage + unreadCount bằng một atomic updateOne, KHÔNG dùng
// read-modify-write + conversation.save(). Tránh lost update khi nhiều tin
// nhắn trong cùng conversation được ghi đồng thời (unreadCount không bị clobber).
// Trả về conversation đã cập nhật (đã fetch lại) cho việc emit/trả response.
export const persistMessageToConversation = async (conversation, message, senderId, participants) => {
    const senderKey = senderId.toString();
    const inc = {};
    const setSender = {};

    for (const participant of participants) {
        const userId = participantUserId(participant);
        if (!userId) {
            continue;
        }

        if (userId === senderKey) {
            setSender[`unreadCount.${userId}`] = 0;
        } else {
            inc[`unreadCount.${userId}`] = 1;
        }
    }

    const update = {
        $set: {
            seenby: [],
            lastMessageAt: message.createdAt,
            lastMessage: {
                _id: message._id,
                content: message.content,
                senderId,
                createdAt: message.createdAt,
            },
            ...setSender,
        },
    };

    if (Object.keys(inc).length > 0) {
        update.$inc = inc;
    }

    await Conversation.updateOne({ _id: conversation._id }, update);

    // B2.5 dual-write: cùng state ghi sang ConversationMember. Không để lỗi collection
    // mới làm gãy luồng gửi tin — Conversation vẫn là nguồn đọc tương thích.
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
        logger.error("Dual-write ConversationMember thất bại:", error);
    }

    return Conversation.findById(conversation._id);
};

// Mỗi user chỉ nhận unreadCount của chính mình, không nhận map của cả room.
export const emitNewMessage = (io, conversation, message, recipientUserIds = []) => {
    const conversationPayload = {
        _id: conversation._id,
        lastMessage: conversation.lastMessage,
        lastMessageAt: conversation.lastMessageAt,
    };

    recipientUserIds.forEach((userId) => {
        const id = userId.toString();
        io.to(id).emit("new-message", {
            message,
            conversation: conversationPayload,
            unreadCount: { [id]: readUnreadCount(conversation.unreadCount, id) },
        });
    });
};

// Giữ nguyên shape Record<userId, number> cho frontend, nhưng chỉ chứa key của user hiện tại.
export const sanitizeConversationForUser = (conversation, userId) => {
    const data = conversation?.toObject
        ? conversation.toObject({ flattenMaps: true })
        : { ...conversation };
    const id = userId.toString();

    return {
        ...data,
        unreadCount: { [id]: readUnreadCount(data.unreadCount, id) },
    };
};
