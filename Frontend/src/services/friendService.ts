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

    async getAllFriendRequest(){
        try {
            const res = await api.get("/friends/requests");
            const {sent, received} = res.data;
            return {sent, received};
        } catch (error) {
            console.error("Lỗi khi lấy danh sách yêu cầu kết bạn:", error);
        }
    },

    async acceptRequest(requestId: string) {
        try {
            const res = await api.post(`/friends/requests/${requestId}/accept`);
            return res.data.requestAcceptedBy;
        } catch (error) {
            console.error("Lỗi khi chấp nhận yêu cầu kết bạn:", error);
        }
    },

    async rejectRequest(requestId: string) {
        try {
            await api.post(`/friends/requests/${requestId}/reject`);
        } catch (error) {
            console.error("Lỗi khi từ chối yêu cầu kết bạn:", error);
        }
    },

    async cancelRequest(requestId: string) {
        try {
            await api.post(`/friends/requests/${requestId}/cancel`);
        } catch (error) {
            console.error("Lỗi khi hủy yêu cầu kết bạn:", error);
        }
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