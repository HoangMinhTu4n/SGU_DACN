import { logger } from "@/shared/lib/logger";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import type { Conversation } from "@/shared/types/chat"
import { ChatCard } from "@/features/chat/components/ChatCard";
import { UnreadCountBadge } from "@/features/chat/components/UnreadCountBadge";
import { GroupChatAvatar } from "@/features/chat/components/GroupChatAvatar";
import { toast } from "sonner";
import { useState } from "react";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";

export const GroupChatCard = ( { convo }: { convo: Conversation }) => {
    const [confirmOpen, setConfirmOpen] = useState(false);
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
            await fetchMessages(id);
        }
    }

    const handleDeleteConversation = async () => {
        try {
            await deleteConversation(convo._id);
            toast.success("Đã xóa cuộc trò chuyện");
        } catch (error) {
            logger.error("Xóa cuộc trò chuyện thất bại", error);
            toast.error("Không thể xóa cuộc trò chuyện. Vui lòng thử lại.");
        }
    };


    return (
        <>
        <ChatCard
            convoId={convo._id}
            name={name}
            timestamp={convo.lastMessage?.createdAt ? new Date(convo.lastMessage.createdAt) : undefined}
            isActive={activeConversationId === convo._id}
            onSelect={(id) => void handleSelectConversation(id)}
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
            onDelete={() => setConfirmOpen(true)}
        
        />
        <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Xóa cuộc trò chuyện"
            description="Nhóm sẽ bị xóa khỏi danh sách của bạn. Hành động này không thể hoàn tác."
            confirmLabel="Xóa"
            destructive
            onConfirm={handleDeleteConversation}
        />
        </>
    )
};