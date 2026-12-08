import { useMemo } from "react";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { DirectMessageCard } from "@/features/chat/components/DirectMessageCard";
import { LoadMoreConversations } from "@/features/chat/components/LoadMoreConversations";

export const DirectMessageList = () => {
    const conversations = useChatStore((state) => state.conversations);

    const directConversations = useMemo(
        () => conversations.filter((conv) => conv.type === "private"),
        [conversations],
    );

    return (
        <div className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {directConversations.map((conv) => (
                    <DirectMessageCard key={conv._id} convo={conv} />
                ))}
            </div>
            <LoadMoreConversations type="private" />
        </div>
    );
};
