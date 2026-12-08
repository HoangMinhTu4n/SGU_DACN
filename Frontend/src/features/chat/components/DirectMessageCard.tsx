import { logger } from "@/shared/lib/logger";
import type { Conversation } from "@/shared/types/chat"
import { ChatCard } from "@/features/chat/components/ChatCard";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { cn } from "@/shared/lib/utils";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { StatusBadge } from "@/features/chat/components/StatusBadge";
import { UnreadCountBadge } from "@/features/chat/components/UnreadCountBadge";
import { useSocketStore } from "@/app/store/useSocketStore";
import { toast } from "sonner";
import { useState } from "react";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";

export const DirectMessageCard = ( { convo }: { convo: Conversation }) => {
    const [confirmOpen, setConfirmOpen] = useState(false);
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
        try {
            await deleteConversation(convo._id);
            toast.success("Đã xóa cuộc trò chuyện");
        } catch (error) {
            logger.error("Xóa cuộc trò chuyện thất bại", error);
            toast.error("Không thể xóa cuộc trò chuyện. Vui lòng thử lại.");
        }
    };

    
    return (<>
    <ChatCard convoId={convo._id} name={otherUser.user.displayName ?? ""}
        timestamp={convo.lastMessage?.createdAt ? new Date(convo.lastMessage.createdAt) : undefined}
        isActive={activeConversationId === convo._id}
        onSelect={(id) => void handleSelectConversation(id)}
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
        onDelete={() => setConfirmOpen(true)}
    />
        <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Xóa cuộc trò chuyện"
            description="Cuộc trò chuyện sẽ bị xóa khỏi danh sách của bạn. Hành động này không thể hoàn tác."
            confirmLabel="Xóa"
            destructive
            onConfirm={handleDeleteConversation}
        />
    </>
    );
};