const readUnreadCount = (unreadCount, userId) => {
    if (!unreadCount) {
        return 0;
    }

    if (typeof unreadCount.get === "function") {
        return Number(unreadCount.get(userId) || 0);
    }

    return Number(unreadCount[userId] || 0);
};

export const updateConversationAfterCreateMessage = (conversation, message, senderId, participants) => {
    conversation.set({
        seenby: [],
        lastMessageAt: message.createdAt,
        lastMessage: {
            _id: message._id,
            content: message.content,
            senderId: senderId,
            createdAt: message.createdAt,
        },
    });

    participants.forEach((participant) => {
        const userId = (participant.user?._id ?? participant.user ?? participant.userId)?.toString();
        if (!userId) {
            return;
        }

        const currentCount = readUnreadCount(conversation.unreadCount, userId);
        const nextCount = userId === senderId.toString() ? 0 : currentCount + 1;
        conversation.unreadCount.set
            ? conversation.unreadCount.set(userId, nextCount)
            : (conversation.unreadCount[userId] = nextCount);
    });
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
