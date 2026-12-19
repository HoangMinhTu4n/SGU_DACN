import type { Socket } from "socket.io-client";
import type { Call } from "@/shared/types/call";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useCallStore } from "@/features/call/store/useCallStore";
import { useFriendStore } from "@/features/friends/store/useFriendStore";

export const registerCallSocketListeners = (socket: Socket) => {
    socket.on("call:incoming", (call: Call) => {
        if (!call?._id) return;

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

    // Contract: luôn match theo payload._id (không dùng callId thay thế).
    socket.on("call:ended", (call: { _id?: string; reason?: string }) => {
        const incoming = useCallStore.getState().incomingCall;
        if (incoming?._id && call?._id === incoming._id) {
            useCallStore.getState().clearIncomingCall();
        }
    });
};
