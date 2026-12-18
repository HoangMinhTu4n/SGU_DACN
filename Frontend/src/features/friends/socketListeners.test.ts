import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Socket } from "socket.io-client";
import type { Friend, FriendRequest } from "@/shared/types/user";
import { registerFriendSocketListeners } from "./socketListeners";

const { friendState, authState } = vi.hoisted(() => ({
    friendState: {
        friends: [] as Friend[],
        receivedList: [] as FriendRequest[],
        sentList: [] as FriendRequest[],
        blockedUsers: [] as string[],
        blockedByUsers: [] as string[],
    },
    authState: { user: { _id: "me" } },
}));

vi.mock("@/features/friends/store/useFriendStore", () => ({
    useFriendStore: {
        setState: (updater: (state: typeof friendState) => Partial<typeof friendState>) => {
            const patch = updater(friendState);
            Object.assign(friendState, patch);
        },
    },
}));

vi.mock("@/features/auth/store/useAuthStore", () => ({
    useAuthStore: { getState: () => authState },
}));

function createFakeSocket() {
    const listeners = new Map<string, Array<(...args: unknown[]) => void>>();
    const socket = {
        on(event: string, handler: (...args: unknown[]) => void) {
            listeners.set(event, [...(listeners.get(event) ?? []), handler]);
            return socket;
        },
    };
    return { socket: socket as unknown as Socket, listeners };
}

const setOnlineUsers = vi.fn();
const getOnlineUsers = vi.fn(() => [] as string[]);

beforeEach(() => {
    friendState.friends = [];
    friendState.receivedList = [];
    friendState.sentList = [];
    friendState.blockedUsers = [];
    friendState.blockedByUsers = [];
    setOnlineUsers.mockClear();
    getOnlineUsers.mockClear();
    getOnlineUsers.mockReturnValue([]);
});

describe("registerFriendSocketListeners", () => {
    it("friend:accepted không thêm trùng friend dù acceptRequest đã thêm trước", () => {
        const { socket, listeners } = createFakeSocket();
        const friend = { _id: "friend-1", username: "bob", displayName: "Bob" } as Friend;
        friendState.friends = [friend];

        registerFriendSocketListeners(socket, { setOnlineUsers, getOnlineUsers });
        listeners.get("friend:accepted")?.forEach((handler) => handler({ friend }));

        expect(friendState.friends).toEqual([friend]);
        expect(setOnlineUsers).toHaveBeenCalledTimes(1);
        expect(setOnlineUsers).toHaveBeenCalledWith(["friend-1"]);
    });

    it("new-friend-request không thêm trùng request", () => {
        const { socket, listeners } = createFakeSocket();
        const request = { _id: "req-1", from: { _id: "friend-1" } } as unknown as FriendRequest;
        friendState.receivedList = [request];

        registerFriendSocketListeners(socket, { setOnlineUsers, getOnlineUsers });
        listeners.get("new-friend-request")?.forEach((handler) => handler(request));

        expect(friendState.receivedList).toEqual([request]);
    });
});
