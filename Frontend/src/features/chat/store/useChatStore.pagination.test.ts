import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Conversation, Message } from "@/shared/types/chat";

const { fetchConversationsService, fetchMessagesService } = vi.hoisted(() => {
    vi.stubGlobal("localStorage", {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
    });
    vi.stubGlobal("window", { localStorage: globalThis.localStorage });
    vi.stubGlobal("sessionStorage", { removeItem: () => {} });
    return { fetchConversationsService: vi.fn(), fetchMessagesService: vi.fn() };
});

vi.mock("@/features/chat/services/chatService", () => ({
    chatService: { fetchConversations: fetchConversationsService, fetchMessages: fetchMessagesService },
}));

import { useChatStore } from "./useChatStore";

const ID = (n: number) => `507f1f77bcf86cd7994390${String(n).padStart(2, "0")}`;

const convo = (
    id: string,
    lastMessageAt: string,
    unreadCount: Record<string, number> = { "user-1": 1 },
): Conversation => ({
    _id: id,
    type: "private",
    group: { name: "", createdBy: "" },
    participants: [],
    lastMessageAt,
    seenby: [],
    lastMessage: null,
    unreadCount,
    createdAt: lastMessageAt,
    updatedAt: lastMessageAt,
});

const c1 = convo(ID(1), "2026-03-03T00:00:00.000Z", { "user-1": 3 });
const c2 = convo(ID(2), "2026-03-02T00:00:00.000Z", { "user-1": 2 });
const c3 = convo(ID(3), "2026-03-01T00:00:00.000Z", { "user-1": 1 });
const validCursor = `${c2.lastMessageAt}|${c2._id}`;

beforeEach(() => {
    vi.clearAllMocks();
    useChatStore.getState().reset();
});

it("giữ duy nhất một tin khi hai lượt tải cùng trả về tin đó", async () => {
    const message: Message = {
        _id: ID(20), conversationId: c1._id, senderId: ID(21),
        content: "Tin nhắn đến cùng lúc tải lịch sử", createdAt: c1.lastMessageAt,
    };
    fetchMessagesService.mockResolvedValue({ messages: [message], cursor: null });

    const store = useChatStore.getState();
    await Promise.all([store.fetchMessages(c1._id), store.addMessage({ ...message })]);

    expect(useChatStore.getState().messages[c1._id]?.items.map((item) => item._id)).toEqual([message._id]);
});

describe("fetchConversations pagination", () => {
    it("không params → service không query; trả đủ danh sách; unreadCount shape không đổi", async () => {
        fetchConversationsService.mockResolvedValueOnce({
            conversations: [c2, c1],
            nextCursor: null,
        });

        await useChatStore.getState().fetchConversations();

        expect(fetchConversationsService).toHaveBeenCalledWith({});
        const state = useChatStore.getState();
        expect(state.conversations.map((c) => c._id)).toEqual([c1._id, c2._id]);
        expect(state.conversations[0].unreadCount).toEqual({ "user-1": 3 });
        expect(Object.keys(state.conversations[0].unreadCount)).toEqual(["user-1"]);
        expect(state.conversationsHasMore).toBe(false);
        expect(state.conversationCursor).toBeNull();
    });

    it("reset:false + limit + cursor → nối, không duplicate, sort newest-first", async () => {
        useChatStore.setState({
            conversations: [c1, c2],
            conversationCursor: validCursor,
            conversationsHasMore: true,
        });
        const nextCursor = `${c3.lastMessageAt}|${c3._id}`;
        fetchConversationsService.mockResolvedValueOnce({
            conversations: [c3],
            nextCursor,
        });

        await useChatStore.getState().fetchConversations({ reset: false, limit: 2, cursor: validCursor });

        expect(fetchConversationsService).toHaveBeenCalledWith({ limit: 2, cursor: validCursor });
        const state = useChatStore.getState();
        expect(state.conversations.map((c) => c._id)).toEqual([c1._id, c2._id, c3._id]);
        expect(new Set(state.conversations.map((c) => c._id)).size).toBe(3);
        expect(state.conversationsHasMore).toBe(true);
        expect(state.conversationCursor).toBe(nextCursor);
    });

    it("nextCursor=null → hết trang", async () => {
        useChatStore.setState({ conversationsHasMore: true, conversationCursor: validCursor });
        fetchConversationsService.mockResolvedValueOnce({ conversations: [c3], nextCursor: null });

        await useChatStore.getState().fetchConversations({ reset: false, limit: 2 });

        expect(useChatStore.getState().conversationsHasMore).toBe(false);
    });

    it("cursor lặp → dừng, không infinite loop", async () => {
        useChatStore.setState({ conversationsHasMore: true, conversationCursor: validCursor });
        fetchConversationsService.mockResolvedValueOnce({ conversations: [], nextCursor: validCursor });

        await useChatStore.getState().fetchConversations({ reset: false, limit: 2, cursor: validCursor });

        expect(useChatStore.getState().conversationsHasMore).toBe(false);
    });

    it("cursor lỗi → không gọi service, dừng", async () => {
        await useChatStore.getState().fetchConversations({ reset: false, cursor: "garbage" });

        expect(fetchConversationsService).not.toHaveBeenCalled();
        expect(useChatStore.getState().conversationsHasMore).toBe(false);
    });

    it("reset mặc định → thay danh sách, không append page cũ", async () => {
        useChatStore.setState({ conversations: [c1, c2] });
        fetchConversationsService.mockResolvedValueOnce({ conversations: [c3], nextCursor: null });

        await useChatStore.getState().fetchConversations();

        expect(useChatStore.getState().conversations.map((c) => c._id)).toEqual([c3._id]);
    });
});

it("khôi phục hội thoại đang mở qua storage và xóa lựa chọn khi reset", async () => {
    const previousStorage = useChatStore.persist.getOptions().storage;
    let saved: unknown;
    useChatStore.persist.setOptions({ storage: {
        getItem: () => saved as ReturnType<NonNullable<typeof previousStorage>["getItem"]>,
        setItem: (_name, value) => { saved = value; },
        removeItem: () => { saved = undefined; },
    } });
    try {
        useChatStore.setState({ conversations: [c1], activeConversationId: c1._id });
        const snapshot = saved;
        useChatStore.setState({ conversations: [], activeConversationId: null });
        saved = snapshot;
        await useChatStore.persist.rehydrate();
        expect(useChatStore.getState().activeConversationId).toBe(c1._id);
        expect(useChatStore.getState().conversations[0]._id).toBe(c1._id);
        expect(useChatStore.getState().messages).toEqual({});
        useChatStore.getState().reset();
        expect(useChatStore.getState().activeConversationId).toBeNull();
    } finally { useChatStore.persist.setOptions({ storage: previousStorage }); }
});
