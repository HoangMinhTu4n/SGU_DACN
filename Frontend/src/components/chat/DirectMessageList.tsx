import { useMemo } from "react";
import { useChatStore } from "@/stores/useChatStore";
import { DirectMessageCard } from "./DirectMessageCard";

export const DirectMessageList = () => {
    const { conversations } = useChatStore();

    const directConversations = useMemo(
        () => conversations.filter((conv) => conv.type === "private"),
        [conversations],
    );

    return (
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {directConversations.map((conv) => (
                <DirectMessageCard key={conv._id} convo={conv} />
            ))}
        </div>
    );
};
