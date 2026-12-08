import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Conversation } from "@/shared/types/chat";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ api: { get } }));

import { chatService } from "@/features/chat/services/chatService";

const conversation = {
    _id: "c1",
    type: "private",
} as Conversation;

beforeEach(() => {
    get.mockReset();
});

describe("fetchConversations", () => {
    it("không args → không query (backward compat) và nextCursor mặc định null", async () => {
        get.mockResolvedValueOnce({ data: { conversations: [conversation] } });

        const result = await chatService.fetchConversations();

        expect(get).toHaveBeenCalledWith("/conversations", undefined);
        expect(result).toEqual({ conversations: [conversation], nextCursor: null });
    });

    it("gửi limit/cursor qua params (axios tự encode '|'), trả nguyên nextCursor", async () => {
        const cursor = "2026-01-01T00:00:00.000Z|507f1f77bcf86cd799439011";
        get.mockResolvedValueOnce({ data: { conversations: [], nextCursor: cursor } });

        const result = await chatService.fetchConversations({ limit: 2, cursor });

        expect(get).toHaveBeenCalledWith("/conversations", { params: { limit: 2, cursor } });
        expect(result.nextCursor).toBe(cursor);
    });

    it("không đưa param undefined vào params", async () => {
        get.mockResolvedValueOnce({ data: { conversations: [], nextCursor: null } });

        await chatService.fetchConversations({ reset: false });

        expect(get).toHaveBeenCalledWith("/conversations", undefined);
    });
});

describe("fetchMessages", () => {
    it("dùng params thay vì nối query string, bỏ cursor rỗng", async () => {
        get.mockResolvedValue({ data: { messages: [], nextCursor: null } });

        await chatService.fetchMessages("c1", "");
        expect(get).toHaveBeenCalledWith("/conversations/c1/messages", { params: { limit: 50 } });

        await chatService.fetchMessages("c1", "date|id");
        expect(get).toHaveBeenLastCalledWith("/conversations/c1/messages", {
            params: { limit: 50, cursor: "date|id" },
        });
    });
});
