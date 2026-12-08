import { logger } from "@/shared/lib/logger";
import { create } from "zustand";
import { io, type Socket } from "socket.io-client";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import type { SocketState } from "@/shared/types/store";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { registerAuthSocketListeners } from "@/features/auth/socketListeners";
import { registerCallSocketListeners } from "@/features/call/socketListeners";
import { registerChatSocketListeners } from "@/features/chat/socketListeners";
import { registerFriendSocketListeners } from "@/features/friends/socketListeners";

const baseURL = import.meta.env.VITE_SOCKET_URL as string | undefined;

export const useSocketStore = create<SocketState>((set, get) => ({
    socket: null,
    onlineUsers: [],

    connectSocket: () => {
        const accessToken = useAuthStore.getState().accessToken;
        if (get().socket) {
            return; // đã có kết nối, không tạo lại
        }

        const socket: Socket = io(baseURL, {
            auth: { token: accessToken },
            transports: ["websocket"],
        });
        set({ socket });

        void useFriendStore.getState().getBlockedList();

        socket.on("connect", () => {
            // Refresh có thể xảy ra trước khi socket connect xong.
            const latestToken = useAuthStore.getState().accessToken;
            if (latestToken) {
                socket.auth = { ...socket.auth, token: latestToken };
            }
        });

        socket.on("connect_error", (error: Error) => {
            logger.error("Không thể kết nối socket:", error.message);
        });

        socket.on("online-users", (userIds: string[]) => {
            set({ onlineUsers: userIds });
        });

        // Listener được gom theo feature; connectSocket() chỉ đăng ký.
        registerAuthSocketListeners(socket);
        registerCallSocketListeners(socket);
        registerChatSocketListeners(socket);
        registerFriendSocketListeners(socket, {
            setOnlineUsers: (ids) => set({ onlineUsers: ids }),
            getOnlineUsers: () => get().onlineUsers,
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
