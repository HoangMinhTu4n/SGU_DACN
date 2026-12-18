import { api } from "@/shared/lib/axios";
import type { Friend, FriendRequest, User } from "@/shared/types/user";

interface SearchResponse {
    user: User | null;
    users: User[]; // contract backend: trả cả user lẫn users
}

interface SendRequestResponse {
    sent: FriendRequest;
    message: string;
}

interface FriendRequestsResponse {
    sent: FriendRequest[];
    received: FriendRequest[];
}

interface AcceptRequestResponse {
    requestAcceptedBy: string;
}

interface FriendListResponse {
    friends?: Friend[];
    friend?: Friend[];
}

export const friendService = {
    async searchPeople(query: string): Promise<Friend[]> {
        const { data } = await api.get<{ users: Friend[] }>("/users/search", { params: { q: query } });
        return data.users;
    },
    async searchByUsername(username: string): Promise<User | null> {
        const res = await api.get<SearchResponse>("/users/search", { params: { username } });
        return res.data.user;
    },

    async sendFriendRequest(to: string, message?: string): Promise<SendRequestResponse> {
        const res = await api.post<SendRequestResponse>("/friends/requests", { to, message });
        return res.data;
    },

    // Các method dưới đây để lỗi đi lên store/component; service không nuốt lỗi.
    async getAllFriendRequest(): Promise<FriendRequestsResponse> {
        const res = await api.get<FriendRequestsResponse>("/friends/requests");
        return { sent: res.data.sent, received: res.data.received };
    },

    async acceptRequest(requestId: string): Promise<string> {
        const res = await api.post<AcceptRequestResponse>(`/friends/requests/${requestId}/accept`);
        return res.data.requestAcceptedBy;
    },

    async rejectRequest(requestId: string): Promise<void> {
        await api.post(`/friends/requests/${requestId}/reject`);
    },

    async cancelRequest(requestId: string): Promise<void> {
        await api.post(`/friends/requests/${requestId}/cancel`);
    },

    async getFriendList(): Promise<Friend[]> {
        const res = await api.get<FriendListResponse>("/friends");
        return res.data.friends ?? res.data.friend ?? [];
    },

    async removeFriend(friendId: string): Promise<void> {
        await api.delete(`/friends/${friendId}`);
    },

    async blockUser(friendId: string): Promise<void> {
        await api.post(`/friends/${friendId}/block`);
    },

    async unblockUser(friendId: string): Promise<void> {
        await api.delete(`/friends/${friendId}/block`);
    },

    async getBlockedList(): Promise<{ blocked: string[]; blockedBy: string[] }> {
        const res = await api.get<{ blocked: string[]; blockedBy: string[] }>("/friends/blocks/list");
        return res.data;
    },
};
