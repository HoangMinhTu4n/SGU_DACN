import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Conversation } from "@/shared/types/chat";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ api: { get, post } }));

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

 describe("file uploads", () => {
    it("giữ tên tệp và caption, báo tiến độ cho cả chat riêng và nhóm", async () => {
        post.mockResolvedValue({ data: { message: { _id: "m1" } } });
        const file = new File(["pdf"], "Báo cáo.pdf", { type: "application/pdf" });
        const progress = vi.fn();
        await chatService.sendPrivateFile("u2", file, "c1", " Ghi chú ", progress);
        await chatService.sendGroupFile("g1", file, " Ghi chú ", progress);
        for (const call of post.mock.calls) {
            const [, form, config] = call as [string, FormData, { onUploadProgress: (event: { loaded: number; total?: number }) => void }];
            expect((form.get("file") as File).name).toBe("Báo cáo.pdf");
            expect(form.get("content")).toBe("Ghi chú");
            config.onUploadProgress({ loaded: 5, total: 10 });
            expect(progress).toHaveBeenLastCalledWith(50);
            config.onUploadProgress({ loaded: 10 });
            expect(progress).toHaveBeenLastCalledWith(null);
        }
    });
});
