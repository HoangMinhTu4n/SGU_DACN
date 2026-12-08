import type { Socket } from "socket.io-client";
import type { Friend, FriendRequest } from "@/shared/types/user";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useFriendStore } from "@/features/friends/store/useFriendStore";

interface OnlineUsersAccessors {
    setOnlineUsers: (ids: string[]) => void;
    getOnlineUsers: () => string[];
}

export const registerFriendSocketListeners = (
    socket: Socket,
    { setOnlineUsers, getOnlineUsers }: OnlineUsersAccessors,
) => {
    socket.on("new-friend-request", (request: FriendRequest) => {
        useFriendStore.setState((state) => ({
            receivedList: [request, ...state.receivedList],
        }));
    });

    socket.on("cancel-friend-request", ({ requestId }: { requestId: string }) => {
        useFriendStore.setState((state) => ({
            receivedList: state.receivedList.filter((req) => req._id !== requestId),
        }));
    });

    socket.on("friend:accepted", ({ friend }: { friend: Friend }) => {
        useFriendStore.setState((state) => ({
            friends: [friend, ...state.friends],
            sentList: state.sentList.filter((req) => req.to?._id !== friend._id),
        }));
        setOnlineUsers([...getOnlineUsers(), friend._id]);
    });

    socket.on("friend:removed", ({ friendId }: { friendId: string }) => {
        useFriendStore.setState((state) => ({
            friends: state.friends.filter((f) => f._id !== friendId),
        }));
        setOnlineUsers(getOnlineUsers().filter((id) => id !== friendId));
    });

    const applyBlockChange = (blockerId: string, blockedId: string, blocked: boolean) => {
        const currentUserId = useAuthStore.getState().user?._id;
        if (!currentUserId) return;

        useFriendStore.setState((state) => {
            if (currentUserId === blockerId) {
                return {
                    blockedUsers: blocked
                        ? state.blockedUsers.includes(blockedId)
                            ? state.blockedUsers
                            : [blockedId, ...state.blockedUsers]
                        : state.blockedUsers.filter((id) => id !== blockedId),
                };
            }

            if (currentUserId === blockedId) {
                return {
                    blockedByUsers: blocked
                        ? state.blockedByUsers.includes(blockerId)
                            ? state.blockedByUsers
                            : [blockerId, ...state.blockedByUsers]
                        : state.blockedByUsers.filter((id) => id !== blockerId),
                };
            }

            return state;
        });
    };

    socket.on("friend:blocked", ({ blockerId, blockedId }: { blockerId: string; blockedId: string }) => {
        applyBlockChange(blockerId, blockedId, true);
    });

    socket.on("friend:unblocked", ({ blockerId, blockedId }: { blockerId: string; blockedId: string }) => {
        applyBlockChange(blockerId, blockedId, false);
    });
};
