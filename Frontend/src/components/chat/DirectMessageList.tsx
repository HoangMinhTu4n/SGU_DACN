import { useChatStore } from "@/stores/useChatStore";
import { DirectMessageCard } from "./DirectMessageCard";

export const DirectMessageList = () => {
    const { conversations } = useChatStore();

    if(!conversations){
        return;
    }

    const directConversations = conversations.filter(conv => conv.type === "private");

    return (
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {
                directConversations.map((conv) => (
                    <DirectMessageCard key={conv._id} convo={conv} />
                ))
            }
        </div>
    );
};
