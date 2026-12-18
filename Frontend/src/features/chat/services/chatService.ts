import type { AxiosProgressEvent } from "axios";
import { api } from "@/shared/lib/axios";
import type {
    Conversation,
    ConversationPageResponse,
    FetchConversationsArgs,
    Message,
} from "@/shared/types/chat";

interface FetchMessageResponse {
    messages: Message[];
    cursor: string | null;
}

interface MessageResponse {
    message: Message;
}

interface RecallResponse {
    message?: Message;
    conversation?: Partial<Conversation> | null;
}

interface CreateConversationResponse {
    conversation: Conversation;
}

const pageLimit = 50;

export type UploadProgress = (percent: number | null) => void;
const uploadConfig = (onProgress?: UploadProgress) => ({
    onUploadProgress: (event: AxiosProgressEvent) => {
        onProgress?.(event.total ? Math.min(100, Math.round(event.loaded * 100 / event.total)) : null);
    },
});

export const chatService = {
    async fetchConversations(args: FetchConversationsArgs = {}): Promise<ConversationPageResponse> {
        const params: Record<string, string | number> = {};
        if (args.limit !== undefined) params.limit = args.limit;
        if (args.cursor !== undefined) params.cursor = args.cursor;

        // Không args → không query: backend trả toàn bộ (backward compat).
        const res = await api.get<ConversationPageResponse>(
            "/conversations",
            Object.keys(params).length > 0 ? { params } : undefined,
        );

        return {
            conversations: res.data.conversations,
            nextCursor: res.data.nextCursor ?? null,
        };
    },

    async fetchMessages(id: string, cursor?: string): Promise<FetchMessageResponse> {
        const params: Record<string, string | number> = { limit: pageLimit };
        if (cursor) params.cursor = cursor;

        // Backend field: nextCursor → normalize ke `cursor` cho store.
        const res = await api.get<{ messages: Message[]; nextCursor?: string | null }>(
            `/conversations/${id}/messages`,
            { params },
        );
        return { messages: res.data.messages, cursor: res.data.nextCursor ?? null };
    },

    async sendPrivateMessage(
        receiverId: string,
        content: string = "",
        type?: string,
        conversationId?: string,
    ): Promise<Message> {
        const res = await api.post<MessageResponse>("/messages/private", {
            receiverId,
            content,
            type,
            conversationId,
        });
        return res.data.message;
    },

    async sendGroupMessage(
        conversationId: string,
        content: string = "",
        type?: string,
    ): Promise<Message> {
        const res = await api.post<MessageResponse>("/messages/group", { conversationId, content, type });
        return res.data.message;
    },

    async sendPrivateFile(receiverId: string, file: File, conversationId?: string, content?: string, onProgress?: UploadProgress): Promise<Message> {
        const formData = new FormData();
        formData.append("receiverId", receiverId);
        formData.append("file", file);
        if (conversationId) formData.append("conversationId", conversationId);
        if (content && content.trim()) formData.append("content", content.trim());

        const res = await api.post<MessageResponse>("/messages/private", formData, uploadConfig(onProgress));
        return res.data.message;
    },

    async sendGroupFile(conversationId: string, file: File, content?: string, onProgress?: UploadProgress): Promise<Message> {
        const formData = new FormData();
        formData.append("conversationId", conversationId);
        formData.append("file", file);
        if (content && content.trim()) formData.append("content", content.trim());

        const res = await api.post<MessageResponse>("/messages/group", formData, uploadConfig(onProgress));
        return res.data.message;
    },

    async markAsSeen(conversationId: string): Promise<void> {
        await api.patch(`/conversations/${conversationId}/seen`);
    },

    async recallMessage(messageId: string): Promise<RecallResponse> {
        const res = await api.patch<RecallResponse>(`/messages/${messageId}/recall`);
        return res.data;
    },

    async createConversation(type: "private" | "group", name?: string, memberIds?: string[]): Promise<Conversation> {
        const res = await api.post<CreateConversationResponse>("/conversations", { type, name, memberIds });
        return res.data.conversation;
    },

    async addGroupMembers(conversationId: string, memberIds: string[]): Promise<Conversation | undefined> {
        const res = await api.patch<CreateConversationResponse>(`/conversations/${conversationId}/members`, { memberIds });
        return res.data.conversation;
    },

    async leaveGroup(conversationId: string): Promise<{ conversationId: string; deleted: boolean }> {
        const res = await api.patch<{ conversationId: string; deleted: boolean }>(
            `/conversations/${conversationId}/leave`,
        );
        return res.data;
    },

    async deleteConversation(conversationId: string): Promise<{ conversationId: string; deletedAt: string }> {
        const res = await api.patch<{ conversationId: string; deletedAt: string }>(
            `/conversations/${conversationId}/delete`,
        );
        return res.data;
    },
};
