import type { Socket } from "socket.io-client";
import type { Conversation, LastMessage, Message } from "@/shared/types/chat";
import { useChatStore } from "@/features/chat/store/useChatStore";

type IncomingConversation = Omit<Conversation, "lastMessage"> & {
    lastMessage: LastMessage & { senderId: string };
};

interface NewMessagePayload {
    message: Message;
    conversation: IncomingConversation;
    unreadCount: Record<string, number>;
}

export const registerChatSocketListeners = (socket: Socket) => {
    socket.on("new-message", ({ message, conversation, unreadCount }: NewMessagePayload) => {
        void useChatStore.getState().addMessage(message);

        const chatState = useChatStore.getState();
        const lastMessage: LastMessage = {
            _id: conversation.lastMessage._id,
            content: conversation.lastMessage.content,
            createdAt: conversation.lastMessage.createdAt,
            sender: {
                _id: conversation.lastMessage.senderId,
                displayName: "",
                avatarUrl: null,
            },
        };

        // unreadCount giữ nguyên shape Record<userId, number> từ backend.
        const updatedConversation: Conversation = {
            ...conversation,
            lastMessage,
            unreadCount,
            seenby: [],
        };

        // Conversation chưa có trong page đã tải: thêm trực tiếp thay vì fetch
        // lại toàn bộ (fetch reset sẽ làm mất các page đã tải).
        const hasConversation = chatState.conversations.some((c) => c._id === conversation._id);
        if (!hasConversation) {
            chatState.addConvo(updatedConversation);
            return;
        }

        if (
            chatState.isChatActive &&
            chatState.activeConversationId === message.conversationId
        ) {
            void chatState.markAsSeen(message.conversationId, true);
        }

        chatState.updateConversation(updatedConversation);
    });

    socket.on("read-message", ({ conversation, lastMessage }: {
        conversation: Conversation;
        lastMessage: LastMessage | null;
    }) => {
        useChatStore.getState().updateConversation({ ...conversation, lastMessage });
    });

    socket.on("message-recalled", ({ message, conversation }: {
        message: Message;
        conversation?: Partial<Conversation> | null;
    }) => {
        if (!message?._id) return;
        useChatStore.getState().applyMessageUpdate(message, conversation);
    });

    socket.on("new-group", (conversation: Conversation) => {
        useChatStore.getState().addConvo(conversation);
        socket.emit("join-conversation", conversation._id);
    });

    socket.on("group-members-updated", (conversation: Conversation) => {
        if (!conversation?._id) return;
        useChatStore.getState().updateConversation(conversation);
    });

    socket.on("group-left", ({ conversationId }: { conversationId: string }) => {
        if (!conversationId) return;
        useChatStore.getState().removeConversation(conversationId);
    });

    socket.on("group-deleted", ({ conversationId }: { conversationId: string }) => {
        if (!conversationId) return;
        useChatStore.getState().removeConversation(conversationId);
    });

    socket.on("conversation:user-profile-updated", ({
        conversationId,
        user,
    }: {
        conversationId: string;
        user: {
            _id: string;
            displayName?: string;
            username?: string;
            avatarUrl?: string | null;
        };
    }) => {
        if (!conversationId || !user?._id) return;
        useChatStore.getState().applyRealtimeUserProfile(conversationId, user);
    });
};
