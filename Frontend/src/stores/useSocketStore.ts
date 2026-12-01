import { logger } from "@/lib/logger";
import {create} from 'zustand';
import {io, type Socket} from 'socket.io-client';
import { useAuthStore } from './useAuthStore';
import type { SocketState } from '@/types/store';
import { useChatStore } from './useChatStore';
import { useFriendStore } from './useFriendStore';
import { useCallStore } from './useCallStore';

const baseURL = import.meta.env.VITE_SOCKET_URL;

export const useSocketStore = create<SocketState>((set,get) => ({
    socket: null,
    onlineUsers: [],
    connectSocket: () => {
        const accessToken = useAuthStore.getState().accessToken;
        const existingSocket = get().socket;

        if(existingSocket){
            return; // đã có kết nối socket, không tạo lại
        }

        const socket: Socket = io(baseURL, {
            auth: {token: accessToken},
            transports: ["websocket"],
        });

        set({ socket });

        useFriendStore.getState().getBlockedList();

        socket.on("connect", () => {
            // Đồng bộ lại token mới nhất nếu refresh xảy ra trước khi socket connect xong.
            const latestToken = useAuthStore.getState().accessToken;
            if (latestToken) {
                socket.auth = { ...socket.auth, token: latestToken };
            }
        });

        socket.on("connect_error", (error: Error) => {
            logger.error("Không thể kết nối socket:", error.message);
        });

        //online users
        socket.on("online-users", (userIds) => {
            set({ onlineUsers: userIds });
        });

        // tin nhắn mới
        socket.on("new-message", ({message, conversation, unreadCount}) => {
            useChatStore.getState().addMessage(message);

            const chatState = useChatStore.getState();
            const hasConversation = chatState.conversations.some((c) => c._id === conversation._id);
            if (!hasConversation) {
                chatState.fetchConversations();
                return;
            }

            const lastMessage = {
                _id: conversation.lastMessage._id,
                content: conversation.lastMessage.content,
                createdAt: conversation.lastMessage.createdAt,
                sender: {
                    _id: conversation.lastMessage.senderId,
                    displayName: "",
                    avatarUrl: null,
                }
            };

            const updatedConversation = {
                ...conversation,
                lastMessage,
                unreadCount,
                seenby: [],
            }

            const isViewingMainChat = window.location.pathname === "/";

                // logger.log(isViewingMainChat);
            if(
                isViewingMainChat &&
                useChatStore.getState().activeConversationId === message.conversationId
            ){
                useChatStore.getState().markAsSeen(message.conversationId, true);
            }

            useChatStore.getState().updateConversation(updatedConversation);
        });

        // read message
        socket.on("read-message",({conversation, lastMessage}) => {
            const updated = {
                ...conversation,
                lastMessage
            };

            useChatStore.getState().updateConversation(updated);
        })

        socket.on("message-recalled", ({ message, conversation }) => {
            if (!message?._id) {
                return;
            }

            useChatStore.getState().applyMessageUpdate(message, conversation);
        });

        // new group chat
        socket.on("new-group", (conversation) => {
            useChatStore.getState().addConvo(conversation);
            socket.emit("join-conversation", conversation._id);
        });

        socket.on("group-members-updated", (conversation) => {
            if (!conversation?._id) {
                return;
            }
            useChatStore.getState().updateConversation(conversation);
        });

        socket.on("group-left", ({ conversationId }) => {
            if (!conversationId) {
                return;
            }
            useChatStore.getState().removeConversation(conversationId);
        });

        socket.on("group-deleted", ({ conversationId }) => {
            if (!conversationId) {
                return;
            }
            useChatStore.getState().removeConversation(conversationId);
        });

        socket.on("call:incoming", (call) => {
            if (!call?._id) {
                return;
            }

            const currentUserId = useAuthStore.getState().user?._id;
            if (currentUserId && call.callBy?.toString() === currentUserId.toString()) {
                return;
            }

            const { blockedUsers, blockedByUsers } = useFriendStore.getState();
            if (call.callBy && (blockedUsers.includes(call.callBy) || blockedByUsers.includes(call.callBy))) {
                return;
            }

            useCallStore.getState().setIncomingCall(call);
        });

        socket.on("call:ended", (call) => {
            const incoming = useCallStore.getState().incomingCall;
            if (incoming?._id && call?._id === incoming._id) {
                useCallStore.getState().clearIncomingCall();
            }
        });

        socket.on("new-friend-request", (request) => {
            useFriendStore.setState((state) => ({
                receivedList: [request, ...state.receivedList]
            }));
        });

        socket.on("cancel-friend-request", ({requestId}) => {
            useFriendStore.setState((state) => ({
                receivedList: state.receivedList.filter((req) => req._id !== requestId)
            }));
        });

        socket.on("friend:accepted", ({ friend }) => {
            useFriendStore.setState((state) => ({
                friends: [friend, ...state.friends],
                sentList: state.sentList.filter((req) => req.to?._id !== friend._id),
            }));
            // useChatStore.getState().fetchConversations();
            set({onlineUsers: [...get().onlineUsers, friend._id]});
        });

        socket.on("conversation:user-profile-updated", ({ conversationId, user }) => {
            if (!conversationId || !user?._id) {
                return;
            }

            useChatStore.getState().applyRealtimeUserProfile(conversationId, user);
        });

        socket.on("friend:removed", ({ friendId }) => {
            useFriendStore.setState((state) => ({
                friends: state.friends.filter((f) => f._id !== friendId)
            }));
            set({onlineUsers: get().onlineUsers.filter((id) => id !== friendId)});
            // useChatStore.getState().fetchConversations();
        });

        socket.on("friend:blocked", ({ blockerId, blockedId }) => {
            const currentUserId = useAuthStore.getState().user?._id;
            if (!currentUserId) {
                return;
            }

            useFriendStore.setState((state) => {
                if (currentUserId === blockerId) {
                    return {
                        blockedUsers: state.blockedUsers.includes(blockedId)
                            ? state.blockedUsers
                            : [blockedId, ...state.blockedUsers],
                    };
                }

                if (currentUserId === blockedId) {
                    return {
                        blockedByUsers: state.blockedByUsers.includes(blockerId)
                            ? state.blockedByUsers
                            : [blockerId, ...state.blockedByUsers],
                    };
                }

                return state;
            });
        });

        socket.on("friend:unblocked", ({ blockerId, blockedId }) => {
            const currentUserId = useAuthStore.getState().user?._id;
            if (!currentUserId) {
                return;
            }

            useFriendStore.setState((state) => {
                if (currentUserId === blockerId) {
                    return {
                        blockedUsers: state.blockedUsers.filter((id) => id !== blockedId),
                    };
                }

                if (currentUserId === blockedId) {
                    return {
                        blockedByUsers: state.blockedByUsers.filter((id) => id !== blockerId),
                    };
                }

                return state;
            });
        });
        
    },

    disconnectSocket: () => {
        const socket = get().socket;
        if (socket) {
            socket.removeAllListeners();
            socket.disconnect();
            set({ socket: null, onlineUsers: [] });
        }
    },
}));