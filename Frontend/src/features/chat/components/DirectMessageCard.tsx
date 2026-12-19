import type { Conversation } from "@/shared/types/chat"
import { ChatCard } from "@/features/chat/components/ChatCard";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { cn } from "@/shared/lib/utils";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { StatusBadge } from "@/features/chat/components/StatusBadge";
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
    const lastMessage = convo.lastMessage?.content || (convo.lastMessage ? "Tệp đính kèm" : "Chưa có tin nhắn");

    const handleSelectConversation = async(id: string) => {
        setActiveConversation(id);
        if(!messages[id]){
            //load tin nhắn nếu chưa có trong store
            await fetchMessages(id);
        }
    }

    const handleDeleteConversation = async () => {
        await deleteConversation(convo._id);
        // Đợi thẻ hội thoại và dialog gỡ khỏi DOM trước khi đặt focus dự phòng.
        requestAnimationFrame(() => document.getElementById("conversation-list")?.focus());
        toast.success("Đã xóa cuộc trò chuyện");
    };

    
    return (<>
    <ChatCard convoId={convo._id} name={otherUser.user.displayName ?? ""}
        timestamp={convo.lastMessage?.createdAt ? new Date(convo.lastMessage.createdAt) : undefined}
        isActive={activeConversationId === convo._id}
        onSelect={(id) => void handleSelectConversation(id)}
        unreadCount={unreadCount}
        leftSection={
            <>
               <UserAvatar type="sidebar" className="size-10 text-sm" name={otherUser.user.displayName ?? ""} avatarUrl={otherUser.user.avatarUrl ?? undefined} />
               <StatusBadge status={onlineUsers.includes(otherUser?.user._id ?? "") ? "online" : "offline"} />
            </>
        }
        subtitle={
            <span className={cn(unreadCount > 0 && "font-medium text-foreground")}>{lastMessage}</span>
        }
        onDelete={() => setConfirmOpen(true)}
    />
        <ConfirmDialog
            returnFocus={() => document.getElementById(`conversation-options-${convo._id}`) ?? document.getElementById("conversation-list")}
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