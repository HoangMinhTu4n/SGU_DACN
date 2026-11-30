import { useMemo } from "react";
import { useChatStore } from "@/stores/useChatStore";
import { GroupChatCard } from "./GroupChatCard";

export const GroupChatList = () => {
    const { conversations } = useChatStore();

    const groupConversations = useMemo(
        () => conversations.filter((conv) => conv.type === "group"),
        [conversations],
    );

    return (
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {groupConversations.map((conv) => (
                <GroupChatCard key={conv._id} convo={conv} />
            ))}
        </div>
    );
};
