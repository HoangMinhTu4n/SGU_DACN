import type { Conversation } from "@/types/chat"
import { ChatCard } from "./ChatCard";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { cn } from "@/lib/utils";
import { UserAvatar } from "./UserAvatar";
import { StatusBadge } from "./StatusBadge";
import { UnreadCountBadge } from "./UnreadCountBadge";
import { useSocketStore } from "@/stores/useSocketStore";
import { toast } from "sonner";

export const DirectMessageCard = ( { convo }: { convo: Conversation }) => {
    const {onlineUsers} = useSocketStore();
    const {user} = useAuthStore();
    const {activeConversationId, setActiveConversation, messages, fetchMessages, deleteConversation} = useChatStore();

    if(!user){
        return null;
    }

    const otherUser = convo.participants.find(p => p.user._id !== user._id);
    if(!otherUser){
        return null;
    }


    const unreadCount = convo.unreadCount[user._id];
    const lastMessage = convo.lastMessage?.content ?? ""; 

    const handleSelectConversation = async(id: string) => {
        setActiveConversation(id);
        if(!messages[id]){
            //load tin nhắn nếu chưa có trong store
            await fetchMessages(id);
        }
    }

    const handleDeleteConversation = async () => {
        const confirmed = window.confirm("Bạn có chắc muốn xóa cuộc trò chuyện này khỏi thiết bị của bạn?");
        if (!confirmed) {
            return;
        }

        try {
            await deleteConversation(convo._id);
            toast.success("Đã xóa cuộc trò chuyện");
        } catch (error) {
            console.error("Xóa cuộc trò chuyện thất bại", error);
            toast.error("Không thể xóa cuộc trò chuyện. Vui lòng thử lại.");
        }
    };

    
    return <ChatCard convoId={convo._id} name={otherUser.user.displayName ?? ""}
        timestamp={convo.lastMessage?.createdAt ? new Date(convo.lastMessage.createdAt) : undefined}
        isActive={activeConversationId === convo._id}
        onSelect={handleSelectConversation}
        unreadCount={unreadCount}
        leftSection={
            <>
               <UserAvatar type="sidebar" name={otherUser.user.displayName ?? ""} avatarUrl={otherUser.user.avatarUrl ?? undefined} />
               <StatusBadge status={onlineUsers.includes(otherUser?.user._id ?? "") ? "online" : "offline"} />
               {unreadCount > 0 && <UnreadCountBadge unreadCount={unreadCount} />}
            </>
        }
        subtitle={
            <p className={cn("text-sm truncate", unreadCount > 0 ? "font-medium text-foreground" : "text-muted-foreground")}>{lastMessage}</p>
        }
        onDelete={handleDeleteConversation}
    />
};