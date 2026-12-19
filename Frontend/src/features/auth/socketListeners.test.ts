import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Socket } from "socket.io-client";
import { registerAuthSocketListeners } from "./socketListeners";

const { triggerForceLogout } = vi.hoisted(() => ({ triggerForceLogout: vi.fn() }));

vi.mock("@/features/auth/store/useAuthStore", () => ({
    useAuthStore: { getState: () => ({ triggerForceLogout }) },
}));

function createFakeSocket() {
    const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
    const socket = {
        on(event: string, handler: (...args: unknown[]) => void) {
            const current = listeners.get(event) ?? [];
            listeners.set(event, [...current, handler]);
            return socket;
        },
    };
    return { socket: socket as unknown as Socket, listeners };
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("registerAuthSocketListeners", () => {
    it("đăng ký force-logout và gọi triggerForceLogout đồng bộ", () => {
        const { socket, listeners } = createFakeSocket();
        registerAuthSocketListeners(socket);

        const handlers = listeners.get("force-logout");
        expect(handlers).toHaveLength(1);

        handlers?.[0]?.({ reason: "signed-out" });
        expect(triggerForceLogout).toHaveBeenCalledTimes(1);
    });
});
