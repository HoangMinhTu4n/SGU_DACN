import { friendService } from "@/services/friendService";
import type { FriendState } from "@/types/store";
import { create } from "zustand";

export const useFriendStore = create<FriendState>()((set,get) => ({
    friends: [],
    loading: false, 
    receivedList: [],
    sentList: [],
    searchByUsername: async (username) => {
        try {
            set({ loading: true });
            const user = await friendService.searchByUsername(username);
            return user;
        } catch (error) {
            console.error("Lỗi xảy ra khi tìm user bằng username",error);
            return null;
        } finally {
            set({ loading: false });
        }
    },
    addFriend: async (to, message) => {
        try {
            set({ loading: true });
            const resultMessage = await friendService.sendFriendRequest(to, message);
            set((state) => ({
                sentList: [resultMessage.sent, ...state.sentList]
            }));
            // console.log(resultMessage.sent)
            // console.log(get().sentList)
            return resultMessage.message;
        } catch (error) {
            console.error("Lỗi xảy ra khi gửi lời mời kết bạn", error);
            return "Gửi lời mời kết bạn thất bại. Vui lòng thử lại.";
        } finally {
            set({ loading: false });
        }
    },
    getAllFriendRequest: async () => {
        try {
            set({ loading: true });

            const result = await friendService.getAllFriendRequest();
            if(!result) return;
            const {sent, received} = result;
            set({sentList: sent, receivedList: received});
        } catch (error) {
            console.error("Lỗi xảy ra khi lấy danh sách lời mời kết bạn", error);
        } finally {
            set({ loading: false });
        }
    },
    acceptRequest: async (requestId) => {
        try {
            set({ loading: true });
            await friendService.acceptRequest(requestId);

            set((state) => ({
                receivedList: state.receivedList.filter((r) => r._id !== requestId)
            }));
        } catch (error) {
            console.error("Lỗi xảy ra khi chấp nhận lời mời kết bạn", error);
        } finally {
            set({ loading: false });
        }
    },
    rejectRequest: async (requestId) => {
        try {
            set({ loading: true });
            await friendService.rejectRequest(requestId);

            set((state) => ({
                receivedList: state.receivedList.filter((r) => r._id !== requestId)
            }));
        } catch (error) {
            console.error("Lỗi xảy ra khi từ chối lời mời kết bạn", error);
        } finally {
            set({ loading: false });
        }
    },
    getFriendList: async () => {
        try {
            set({ loading: true });
            const friends = await friendService.getFriendList();
            set({friends: friends});
        } catch (error) {
            console.error("Lỗi xảy ra khi lấy danh sách bạn bè", error);
            set({friends: []});
        } finally {
            set({ loading: false });
        }
    },
}));