import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Message } from "@/shared/types/chat";

const mocks = vi.hoisted(() => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
    vi.stubGlobal("window", { localStorage: globalThis.localStorage });
    vi.stubGlobal("sessionStorage", { removeItem: () => {} });
    return { private: vi.fn(), group: vi.fn(), history: vi.fn() };
});
vi.mock("@/features/chat/services/chatService", () => ({
    chatService: { sendPrivateMessage: mocks.private, sendGroupMessage: mocks.group, fetchMessages: mocks.history },
}));
vi.mock("@/shared/lib/logger", () => ({ logger: { error: vi.fn() } }));

import { useChatStore } from "./useChatStore";
import { useAuthStore } from "@/features/auth/store/useAuthStore";

const makeMessage = (id = "ack-1"): Message => ({
    _id: id, conversationId: "conversation-1", senderId: "me", content: "Tin NET-01", type: "text", createdAt: "2026-12-19T14:00:00.000Z",
});
const bucket = () => ({ items: [] as Message[], hasMore: true, nextCursor: "cursor-unchanged" });

beforeEach(() => {
    vi.resetAllMocks();
    useChatStore.getState().reset();
    useAuthStore.setState({ user: { _id: "me", username: "me", displayName: "Người gửi", email: "me@example.com" } });
    useChatStore.setState({ activeConversationId: "conversation-1", messages: { "conversation-1": bucket(), "conversation-2": bucket() } });
    mocks.history.mockResolvedValue({ messages: [], cursor: null });
});

for (const kind of ["private", "group"] as const) {
    const send = () => kind === "private"
        ? useChatStore.getState().sendPrivateMessage("other", "Tin NET-01")
        : useChatStore.getState().sendGroupMessage("conversation-1", "Tin NET-01");
    describe(`NET-01: ${kind}`, () => {
        it("hiện tin từ HTTP thành công dù không có sự kiện socket, không tải lại lịch sử đã có", async () => {
            mocks[kind].mockResolvedValue(makeMessage());
            await send();
            const state = useChatStore.getState();
            expect(state.messages["conversation-1"].items).toEqual([{ ...makeMessage(), isOwn: true }]);
            expect(mocks.history).not.toHaveBeenCalled();
            expect(state.messages["conversation-1"]).toMatchObject({ hasMore: true, nextCursor: "cursor-unchanged" });
        });

        it("không nhân đôi khi socket tới sau HTTP", async () => {
            mocks[kind].mockResolvedValue(makeMessage());
            await send();
            expect(useChatStore.getState().messages["conversation-1"].items).toHaveLength(1);
            await useChatStore.getState().addMessage(makeMessage());
            expect(useChatStore.getState().messages["conversation-1"].items.map(m => m._id)).toEqual(["ack-1"]);
        });

        it("không nhân đôi khi socket tới trước HTTP", async () => {
            let acknowledge!: (message: Message) => void;
            mocks[kind].mockReturnValue(new Promise<Message>(resolve => { acknowledge = resolve; }));
            const pending = send();
            await useChatStore.getState().addMessage(makeMessage());
            acknowledge(makeMessage());
            await pending;
            expect(useChatStore.getState().messages["conversation-1"].items.map(m => m._id)).toEqual(["ack-1"]);
        });

        it("HTTP lỗi không thêm tin; thử lại thành công mới thêm", async () => {
            mocks[kind].mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(makeMessage());
            expect(await send()).toBeUndefined();
            expect(useChatStore.getState().messages["conversation-1"].items).toHaveLength(0);
            await send();
            expect(useChatStore.getState().messages["conversation-1"].items).toHaveLength(1);
        });

        it("phản hồi vẫn vào đúng hội thoại nếu người dùng đã chuyển chat", async () => {
            let acknowledge!: (message: Message) => void;
            mocks[kind].mockReturnValue(new Promise<Message>(resolve => { acknowledge = resolve; }));
            const pending = send();
            useChatStore.getState().setActiveConversation("conversation-2");
            acknowledge(makeMessage());
            await pending;
            const state = useChatStore.getState();
            expect(state.activeConversationId).toBe("conversation-2");
            expect(state.messages["conversation-1"].items).toHaveLength(1);
            expect(state.messages["conversation-2"].items).toHaveLength(0);
        });
    });
}
