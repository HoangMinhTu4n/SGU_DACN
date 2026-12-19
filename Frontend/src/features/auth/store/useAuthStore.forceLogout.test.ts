import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/shared/types/user";

const mocks = vi.hoisted(() => {
    // zustand/persist cần storage có sẵn lúc import store (env node).
    vi.stubGlobal("localStorage", {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
    });
    vi.stubGlobal("sessionStorage", { removeItem: () => {} });

    return {
        signOut: vi.fn(),
        resetChat: vi.fn(),
        clearIncomingCall: vi.fn(),
    };
});

vi.mock("@/features/auth/services/authService", () => ({
    authService: { signOut: mocks.signOut },
}));
vi.mock("@/features/chat/store/useChatStore", () => ({
    useChatStore: {
        getState: () => ({ reset: mocks.resetChat }),
        persist: { clearStorage: vi.fn() },
    },
}));
vi.mock("@/features/friends/store/useFriendStore", () => ({ useFriendStore: { getState: () => ({}) } }));
vi.mock("@/features/call/store/useCallStore", () => ({
    useCallStore: { getState: () => ({ clearIncomingCall: mocks.clearIncomingCall }) },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useAuthStore } from "@/features/auth/store/useAuthStore";

beforeEach(() => {
    vi.clearAllMocks();
    // Env node không có localStorage: inject persist API để clearState chạy được.
    Object.defineProperty(useAuthStore, "persist", {
        value: { clearStorage: vi.fn() },
        configurable: true,
        writable: true,
    });
    useAuthStore.setState({
        accessToken: "access-token",
        user: { _id: "user-1" } as unknown as User,
        forceLoggedOut: false,
    });
});

describe("triggerForceLogout", () => {
    it("clear state, dọn call/chat và KHÔNG gọi REST sign-out", () => {
        useAuthStore.getState().triggerForceLogout();

        const state = useAuthStore.getState();
        expect(state.accessToken).toBeNull();
        expect(state.user).toBeNull();
        expect(state.forceLoggedOut).toBe(true);
        expect(mocks.resetChat).toHaveBeenCalledTimes(1);
        expect(mocks.clearIncomingCall).toHaveBeenCalledTimes(1);
        expect(mocks.signOut).not.toHaveBeenCalled();
    });

    it("event lặp (multi-tab) không xử lý lại", () => {
        useAuthStore.getState().triggerForceLogout();
        useAuthStore.getState().triggerForceLogout();

        expect(mocks.resetChat).toHaveBeenCalledTimes(1);
        expect(mocks.clearIncomingCall).toHaveBeenCalledTimes(1);
    });
});
