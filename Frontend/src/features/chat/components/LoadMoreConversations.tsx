import { Button } from "@/shared/ui/button";
import { useChatStore } from "@/features/chat/store/useChatStore";

/** Nút "Xem thêm" — chỉ hiện ở danh sách có item cuối của page hiện tại. */
export const LoadMoreConversations = ({ type }: { type?: "private" | "group" } = {}) => {
    const hasMore = useChatStore((state) => state.conversationsHasMore);
    const typeHint = useChatStore((state) => state.lastPageTypeHint);
    const loadingMore = useChatStore((state) => state.convoLoadingMore);
    const fetchConversations = useChatStore((state) => state.fetchConversations);

    if (!hasMore || (type && typeHint !== null && typeHint !== type)) return null;

    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full shrink-0"
            disabled={loadingMore}
            onClick={() => void fetchConversations({ reset: false, limit: 20 })}
        >
            {loadingMore ? "Đang tải..." : "Xem thêm"}
        </Button>
    );
};
