import type { Conversation, FetchConversationsArgs } from "@/shared/types/chat";

export type { FetchConversationsArgs };

const timeOf = (value?: string | null): number => {
    if (!value) return 0;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
};

/** Khớp thứ tự backend: lastMessageAt || createdAt, rồi createdAt, rồi _id (mới trước). */
export const sortConversationsNewestFirst = (conversations: Conversation[]): Conversation[] =>
    [...conversations].sort((a, b) => {
        const byActivity = timeOf(b.lastMessageAt || b.createdAt) - timeOf(a.lastMessageAt || a.createdAt);
        if (byActivity !== 0) return byActivity;

        const byCreated = timeOf(b.createdAt) - timeOf(a.createdAt);
        if (byCreated !== 0) return byCreated;

        return b._id.localeCompare(a._id);
    });

/** Nối page mới vào page cũ, dedupe theo _id. Không đổi shape unreadCount. */
export const mergeConversationPage = (current: Conversation[], incoming: Conversation[]): Conversation[] => {
    if (incoming.length === 0) return current;

    const byId = new Map(current.map((conversation) => [conversation._id, conversation]));
    for (const conversation of incoming) {
        const existing = byId.get(conversation._id);
        byId.set(conversation._id, existing ? { ...existing, ...conversation } : conversation);
    }

    return [...byId.values()];
};

/**
 * Cursor sai được backend bỏ qua (coi như page đầu) → server trả lại chính cursor đã gửi.
 * Coi như hết trang để không fetch vô hạn.
 */
export const isRepeatedCursor = (requestedCursor: string | null, nextCursor: string | null): boolean =>
    nextCursor !== null && nextCursor === requestedCursor;

interface ParsedCursor {
    date: number;
    id: string;
}

/** Format backend: `<ISO date>|<24-hex objectId>`. */
export const parseConversationCursor = (cursor: string | null | undefined): ParsedCursor | null => {
    if (!cursor) return null;
    const separator = cursor.indexOf("|");
    if (separator <= 0) return null;

    const date = Date.parse(cursor.slice(0, separator));
    const id = cursor.slice(separator + 1);
    if (Number.isNaN(date) || !/^[0-9a-fA-F]{24}$/.test(id)) return null;

    return { date, id };
};

/**
 * Backend lọc strictly older. Nếu item đầu page mới không cũ hơn cursor thì
 * cursor đã bị bỏ qua (sai format) → không nối page đầu vào danh sách cũ.
 */
export const isCursorIgnored = (cursor: string | null, conversations: Conversation[]): boolean => {
    const parsed = parseConversationCursor(cursor);
    if (!parsed) return true;

    const newest = conversations[0];
    if (!newest) return false;

    const activity = timeOf(newest.lastMessageAt || newest.createdAt);
    return activity > parsed.date || (activity === parsed.date && newest._id >= parsed.id);
};

/** Gợi ý danh sách nào nên hiện nút "Xem thêm" (item cuối page là ranh giới tiếp theo). */
export const getPageTypeHint = (conversations: Conversation[]): Conversation["type"] | null =>
    conversations.length > 0 ? conversations[conversations.length - 1].type : null;
