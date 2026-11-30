import { friendService } from "@/services/friendService";
import type { FriendRequest } from "@/types/user";
import type { FriendState } from "@/types/store";
import { create } from "zustand";

export const useFriendStore = create<FriendState>()((set) => ({
    friends: [],
    loading: false, 
    receivedList: [],
    sentList: [],
    blockedUsers: [],
    blockedByUsers: [],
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
            const result = await friendService.getAllFriendRequest();
            const isExist = result?.received.find((r: FriendRequest) => r._id === requestId);
            if (!isExist)  {
                return false;
            }
            await friendService.acceptRequest(requestId);

            set((state) => ({
                receivedList: state.receivedList.filter((r) => r._id !== requestId),
                friends: [isExist.from, ...state.friends]
            }));

            // useChatStore.getState().fetchConversations();
            return true;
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
    cancelSentRequest: async (requestId: string) => {
        try {
            set({ loading: true });
            await friendService.cancelRequest(requestId);
            set((state) => ({
                sentList: state.sentList.filter((r) => r._id !== requestId)
            }));
        } catch (error) {
            console.error("Lỗi xảy ra khi hủy lời mời kết bạn", error);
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
    removeFriend: async (friendId: string) => {
        try {
            set({ loading: true });
            await friendService.removeFriend(friendId);
            set((state) => ({
                friends: state.friends.filter((friend) => friend._id !== friendId)
            }));
            // useChatStore.getState().fetchConversations();
        } catch (error) {
            console.error("Lỗi xảy ra khi hủy kết bạn", error);
        } finally {
            set({ loading: false });
        }
    },
    getBlockedList: async () => {
        try {
            const data = await friendService.getBlockedList();
            if (!data) {
                return;
            }
            set({ blockedUsers: data.blocked ?? [], blockedByUsers: data.blockedBy ?? [] });
        } catch (error) {
            console.error("Lỗi xảy ra khi lấy danh sách chặn", error);
        }
    },
    blockUser: async (friendId: string) => {
        try {
            set({ loading: true });
            await friendService.blockUser(friendId);
            set((state) => ({
                blockedUsers: state.blockedUsers.includes(friendId)
                    ? state.blockedUsers
                    : [friendId, ...state.blockedUsers],
            }));
        } catch (error) {
            console.error("Lỗi xảy ra khi chặn người dùng", error);
        } finally {
            set({ loading: false });
        }
    },
    unblockUser: async (friendId: string) => {
        try {
            set({ loading: true });
            await friendService.unblockUser(friendId);
            set((state) => ({
                blockedUsers: state.blockedUsers.filter((id) => id !== friendId),
            }));
        } catch (error) {
            console.error("Lỗi xảy ra khi bỏ chặn", error);
        } finally {
            set({ loading: false });
        }
    },
}));