import { describe, expect, it } from "vitest";
import type { Conversation } from "@/shared/types/chat";
import {
    getPageTypeHint,
    isCursorIgnored,
    isRepeatedCursor,
    mergeConversationPage,
    parseConversationCursor,
    sortConversationsNewestFirst,
} from "@/shared/lib/conversationPagination";

const convo = (id: string, lastMessageAt: string, createdAt = lastMessageAt, unreadCount: Record<string, number> = {}): Conversation => ({
    _id: id,
    type: "private",
    group: { name: "", createdBy: "" },
    participants: [],
    lastMessageAt,
    seenby: [],
    lastMessage: null,
    unreadCount,
    createdAt,
    updatedAt: createdAt,
});

describe("sortConversationsNewestFirst", () => {
    it("xếp theo lastMessageAt (không phải createdAt), mới trước", () => {
        const result = sortConversationsNewestFirst([
            convo("old", "2026-01-01T00:00:00.000Z", "2026-02-01T00:00:00.000Z"),
            convo("new", "2026-03-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z"),
        ]);

        expect(result.map((c) => c._id)).toEqual(["new", "old"]);
    });

    it("fallback createdAt và tie-break _id khi cùng thời điểm", () => {
        const result = sortConversationsNewestFirst([
            convo("a", "", "2026-01-01T00:00:00.000Z"),
            convo("b", "", "2026-02-01T00:00:00.000Z"),
        ]);
        expect(result.map((c) => c._id)).toEqual(["b", "a"]);

        const tied = sortConversationsNewestFirst([
            convo("aaa", "2026-01-01T00:00:00.000Z"),
            convo("bbb", "2026-01-01T00:00:00.000Z"),
        ]);
        expect(tied.map((c) => c._id)).toEqual(["bbb", "aaa"]);
    });
});

describe("mergeConversationPage", () => {
    it("nối page mới, dedupe _id và giữ shape unreadCount", () => {
        const current = [convo("c1", "2026-03-01T00:00:00.000Z")];
        const incoming = [
            convo("c1", "2026-03-01T00:00:00.000Z", "2026-03-01T00:00:00.000Z", { "user-1": 2 }),
            convo("c2", "2026-02-01T00:00:00.000Z", "2026-02-01T00:00:00.000Z", { "user-1": 1 }),
        ];

        const result = mergeConversationPage(current, incoming);

        expect(result.map((c) => c._id)).toEqual(["c1", "c2"]);
        expect(result[0].unreadCount).toEqual({ "user-1": 2 });
        expect(result[1].unreadCount).toEqual({ "user-1": 1 });
    });

    it("không đổi mảng khi page rỗng", () => {
        const current = [convo("c1", "2026-03-01T00:00:00.000Z")];
        expect(mergeConversationPage(current, [])).toBe(current);
    });
});

describe("isRepeatedCursor", () => {
    it("chỉ chặn khi server trả đúng cursor đã gửi", () => {
        expect(isRepeatedCursor("date|id", "date|id")).toBe(true);
        expect(isRepeatedCursor("date|id", "date2|id2")).toBe(false);
        expect(isRepeatedCursor("date|id", null)).toBe(false);
        expect(isRepeatedCursor(null, "date|id")).toBe(false);
    });
});

const VALID_CURSOR = "2026-02-01T00:00:00.000Z|507f1f77bcf86cd799439011";

describe("parseConversationCursor", () => {
    it("chấp nhận <ISO>|<24hex>", () => {
        expect(parseConversationCursor(VALID_CURSOR)).toEqual({
            date: Date.parse("2026-02-01T00:00:00.000Z"),
            id: "507f1f77bcf86cd799439011",
        });
    });

    it("từ chối cursor sai format", () => {
        expect(parseConversationCursor("garbage")).toBeNull();
        expect(parseConversationCursor("2026-02-01T00:00:00.000Z|abc")).toBeNull();
        expect(parseConversationCursor(null)).toBeNull();
    });
});

describe("isCursorIgnored", () => {
    it("chặn page đầu được trả lại khi cursor sai", () => {
        const firstPage = [convo("507f1f77bcf86cd799439012", "2026-03-01T00:00:00.000Z")];
        expect(isCursorIgnored("garbage", firstPage)).toBe(true);
        expect(isCursorIgnored(VALID_CURSOR, firstPage)).toBe(true);
    });

    it("không chặn page cũ hơn cursor hợp lệ", () => {
        const olderPage = [convo("507f1f77bcf86cd799439010", "2026-01-01T00:00:00.000Z")];
        expect(isCursorIgnored(VALID_CURSOR, olderPage)).toBe(false);
    });
});

describe("getPageTypeHint", () => {
    it("lấy type của item cuối page", () => {
        const group = convo("g1", "2026-01-01T00:00:00.000Z");
        group.type = "group";
        expect(getPageTypeHint([convo("c1", "2026-03-01T00:00:00.000Z"), group])).toBe("group");
        expect(getPageTypeHint([])).toBeNull();
    });
});
