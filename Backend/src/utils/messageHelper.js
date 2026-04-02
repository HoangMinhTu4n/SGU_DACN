export const updateConversationAfterCreateMessage = async (conversation, message, senderId, participants) => {
    try {
        conversation.set({
            seenby: [],
            lastMessageAt: message.createdAt,
            lastMessage: {
                _id: message._id,
                content: message.content,
                senderId: senderId,
                createdAt: message.createdAt,
            }
        })

        //  Cập nhật số lượng tin nhắn chưa đọc cho tất cả người tham gia, trừ người gửi
        participants.forEach((p) => {
            const currentUnreadCount = conversation.unreadCount.get(p.user.toString()) || 0;
            conversation.unreadCount.set(p.user.toString(), p.user.toString() === senderId.toString() ? 0 : currentUnreadCount + 1);
            
        });




    } catch (error) {
        console.error("Error updating conversation:", error);
    }
};

export const emitNewMessage = (io, conversation, message) => {
    io.to(conversation._id.toString()).emit("new-message", {
        message,
        conversation: {
            _id: conversation._id,
            lastMessage: conversation.lastMessage,
            lastMessageAt: conversation.lastMessageAt,
        },
        unreadCount: conversation.unreadCount,
    });
};
