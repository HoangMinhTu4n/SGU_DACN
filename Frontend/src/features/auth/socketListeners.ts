import type { Socket } from "socket.io-client";
import { useAuthStore } from "@/features/auth/store/useAuthStore";

/** Server disconnect ngay sau emit: handler phải đồng bộ, không gọi REST. */
export const registerAuthSocketListeners = (socket: Socket) => {
    socket.on("force-logout", () => {
        useAuthStore.getState().triggerForceLogout();
    });
};
