import { useMemo } from "react";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { GroupChatCard } from "@/features/chat/components/GroupChatCard";
import { LoadMoreConversations } from "@/features/chat/components/LoadMoreConversations";

export const GroupChatList = () => {
    const conversations = useChatStore((state) => state.conversations);

    const groupConversations = useMemo(
        () => conversations.filter((conv) => conv.type === "group"),
        [conversations],
    );

    return (
        <div className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {groupConversations.map((conv) => (
                    <GroupChatCard key={conv._id} convo={conv} />
                ))}
            </div>
            <LoadMoreConversations type="group" />
        </div>
    );
};
