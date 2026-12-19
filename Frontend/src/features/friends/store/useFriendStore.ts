import { logger } from "@/shared/lib/logger";
import { friendService } from "@/features/friends/services/friendService";
import type { FriendRequest } from "@/shared/types/user";
import type { FriendState } from "@/shared/types/store";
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
            logger.error("Lỗi xảy ra khi tìm user bằng username",error);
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
            // logger.log(resultMessage.sent)
            // logger.log(get().sentList)
            return resultMessage.message;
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
            logger.error("Lỗi xảy ra khi lấy danh sách lời mời kết bạn", error);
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

            const incomingFriend = isExist.from;
            set((state) => ({
                receivedList: state.receivedList.filter((r) => r._id !== requestId),
                friends: incomingFriend && !state.friends.some((f) => f._id === incomingFriend._id)
                    ? [incomingFriend, ...state.friends]
                    : state.friends
            }));

            // useChatStore.getState().fetchConversations();
            return true;
        } catch (error) {
            logger.error("Lỗi xảy ra khi chấp nhận lời mời kết bạn", error);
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
            logger.error("Lỗi xảy ra khi lấy danh sách bạn bè", error);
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
            logger.error("Lỗi xảy ra khi hủy kết bạn", error);
            throw error;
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
            logger.error("Lỗi xảy ra khi lấy danh sách chặn", error);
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
            logger.error("Lỗi xảy ra khi chặn người dùng", error);
            throw error;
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
            logger.error("Lỗi xảy ra khi bỏ chặn", error);
        } finally {
            set({ loading: false });
        }
    },
}));