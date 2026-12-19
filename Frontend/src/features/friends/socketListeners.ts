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
        // API getAllFriendRequest() và socket có thể trả cùng 1 request → dedupe theo _id.
        useFriendStore.setState((state) => ({
            receivedList: state.receivedList.some((req) => req._id === request._id)
                ? state.receivedList
                : [request, ...state.receivedList],
        }));
    });

    socket.on("cancel-friend-request", ({ requestId }: { requestId: string }) => {
        useFriendStore.setState((state) => ({
            receivedList: state.receivedList.filter((req) => req._id !== requestId),
        }));
    });

    socket.on("friend:accepted", ({ friend }: { friend: Friend }) => {
        // Bên accept cũng tự thêm friend trong acceptRequest → socket event có thể
        // đến trước/sau → dedupe để không render trùng key trong danh sách bạn bè.
        useFriendStore.setState((state) => ({
            friends: state.friends.some((item) => item._id === friend._id)
                ? state.friends
                : [friend, ...state.friends],
            sentList: state.sentList.filter((req) => req.to?._id !== friend._id),
        }));
        const onlineUsers = getOnlineUsers();
        if (!onlineUsers.includes(friend._id)) {
            setOnlineUsers([...onlineUsers, friend._id]);
        }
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
