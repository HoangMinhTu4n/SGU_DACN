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

        socket.on("connect", () => {

            console.log("Đã kết nối với socket");
        })

        //online users
        socket.on("online-users", (userIds) => {
            set({ onlineUsers: userIds });
        });

        // tin nhắn mới
        socket.on("new-message", ({message, conversation, unreadCount}) => {
            useChatStore.getState().addMessage(message);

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

                // console.log(isViewingMainChat);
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

        // new group chat
        socket.on("new-group", (conversation) => {
            useChatStore.getState().addConvo(conversation);
            socket.emit("join-conversation", conversation._id);
        });

        socket.on("call:incoming", (call) => {
            if (!call?._id) {
                return;
            }

            const currentUserId = useAuthStore.getState().user?._id;
            if (currentUserId && call.callBy?.toString() === currentUserId.toString()) {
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

        socket.on("conversation:user-profile-updated", ({ conversationId, user }) => {
            if (!conversationId || !user?._id) {
                return;
            }

            useChatStore.getState().applyRealtimeUserProfile(conversationId, user);
        });

        
    },

    disconnectSocket: () => {
        const socket = get().socket;
        if(socket){
            socket.disconnect();
            set({socket: null});
        }
    },
}));