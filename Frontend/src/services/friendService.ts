import api from "@/lib/axios";

export const friendService = {
    async searchByUsername(username: string) {
        const res = await api.get(`/users/search?username=${username}`);
        return res.data.user;
    },

    async sendFriendRequest(to: string, message?: string) {
        const res = await api.post("/friends/requests", {
            to,
            message
        });
        return res.data;
    },

    // Các method dưới đây để lỗi đi lên store/component; service không nuốt lỗi.
    async getAllFriendRequest(){
        const res = await api.get("/friends/requests");
        const {sent, received} = res.data;
        return {sent, received};
    },

    async acceptRequest(requestId: string) {
        const res = await api.post(`/friends/requests/${requestId}/accept`);
        return res.data.requestAcceptedBy;
    },

    async rejectRequest(requestId: string) {
        await api.post(`/friends/requests/${requestId}/reject`);
    },

    async cancelRequest(requestId: string) {
        await api.post(`/friends/requests/${requestId}/cancel`);
    },

    async getFriendList() {
        const res = await api.get("/friends");
        return res.data.friends;
    },

    async removeFriend(friendId: string) {
        const res = await api.delete(`/friends/${friendId}`);
        return res.data;
    },

    async blockUser(friendId: string) {
        const res = await api.post(`/friends/${friendId}/block`);
        return res.data;
    },

    async unblockUser(friendId: string) {
        const res = await api.delete(`/friends/${friendId}/block`);
        return res.data;
    },

    async getBlockedList() {
        const res = await api.get("/friends/blocks/list");
        return res.data as { blocked: string[]; blockedBy: string[] };
    },
    
}