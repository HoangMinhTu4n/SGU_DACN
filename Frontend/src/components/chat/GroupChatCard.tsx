import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import type { Conversation } from "@/types/chat"
import { ChatCard } from "./ChatCard";
import { UnreadCountBadge } from "./UnreadCountBadge";
import { GroupChatAvatar } from "./GroupChatAvatar";
import { toast } from "sonner";

export const GroupChatCard = ( { convo }: { convo: Conversation }) => {
    const {user} = useAuthStore();
    const {activeConversationId, setActiveConversation, messages, fetchMessages, deleteConversation} = useChatStore();

    if(!user){
        return null;
    }

    const unreadCount = convo.unreadCount[user._id];
    const name = convo.group?.name ?? "";
    const handleSelectConversation = async(id: string) => {
        setActiveConversation(id);
        if(!messages[id]){
            //todo: fetch messages nếu chưa có trong store
            await fetchMessages();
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


    return (
        <ChatCard
            convoId={convo._id}
            name={name}
            timestamp={convo.lastMessage?.createdAt ? new Date(convo.lastMessage.createdAt) : undefined}
            isActive={activeConversationId === convo._id}
            onSelect={handleSelectConversation}
            unreadCount={unreadCount}
            leftSection={
                <>
                    {unreadCount > 0 && <UnreadCountBadge unreadCount={unreadCount} />}
                    <GroupChatAvatar participants={convo.participants} type="chat"/>
                </>
            }
            subtitle={
                <p className="text-sm truncate text-muted-foreground">{convo.participants.length} thành viên</p> 
            }
            onDelete={handleDeleteConversation}
        
        />
    )
};