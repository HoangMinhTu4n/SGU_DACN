import api from "@/lib/axios";
import type { ConversationResponse, Message } from "@/types/chat";

interface FetchMessageProps {
    messages: Message[];
    cursor?: string;
}

const pageLimit = 50;

export const chatService = {
    async fetchConversations(): Promise<ConversationResponse> {
        const res = await api.get("/conversations");
        return res.data;
    },

    async fetchMessages(id: string, cursor?: string): Promise<FetchMessageProps> {
        const res = await api.get(`/conversations/${id}/messages?limit=${pageLimit}&cursor=${cursor}`);
            
        return {messages: res.data.messages, cursor: res.data.nextCursor};
    },

    async sendPrivateMessage(receiverId: string, 
        content: string = "", 
        type?: string, 
        conversationId?: string
    ){
        const res = await api.post("/messages/private", {
            receiverId: receiverId,
            content,
            type,
            conversationId,
        });

        return res.data.message;
    },

    async sendGroupMessage(conversationId: string, 
        content: string = "", 
        type?: string, 
    ){
        const res = await api.post("/messages/group", {
            conversationId,
            content,
            type,
        });

        return res.data.message;
    }, 

    async sendPrivateFile(receiverId: string, file: File, conversationId?: string, content?: string) {
        const formData = new FormData();
        formData.append('receiverId', receiverId);
        formData.append('file', file);

        if (conversationId) {
            formData.append('conversationId', conversationId);
        }

        if (content && content.trim()) {
            formData.append('content', content.trim());
        }

        const res = await api.post('/messages/private', formData);

        return res.data.message;
    },

    async sendGroupFile(conversationId: string, file: File, content?: string) {
        const formData = new FormData();
        formData.append('conversationId', conversationId);
        formData.append('file', file);

        if (content && content.trim()) {
            formData.append('content', content.trim());
        }

        const res = await api.post('/messages/group', formData);

        return res.data.message;
    },

    async markAsSeen(conversationId: string){
        const res = await api.patch(`/conversations/${conversationId}/seen`);
        return res.data;
    },

    async recallMessage(messageId: string) {
        const res = await api.patch(`/messages/${messageId}/recall`);
        return res.data;
    },

    async createConversation (type: "private" | "group", name?: string, memberIds?: string[]) {
        const res =  await api.post("/conversations", {
            type,
            name,
            memberIds,
        });
        return res.data.conversation;
    },

    async addGroupMembers(conversationId: string, memberIds: string[]) {
        const res = await api.patch(`/conversations/${conversationId}/members`, {
            memberIds,
        });
        return res.data.conversation;
    },

    async leaveGroup(conversationId: string) {
        const res = await api.patch(`/conversations/${conversationId}/leave`);
        return res.data as { conversationId: string; deleted: boolean };
    },
    async deleteConversation(conversationId: string) {
        const res = await api.patch(`/conversations/${conversationId}/delete`);
        return res.data as { conversationId: string; deletedAt: string };
    }
};