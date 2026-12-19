import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import type { Conversation } from "@/shared/types/chat"
import { ChatCard } from "@/features/chat/components/ChatCard";
import { Users } from "lucide-react";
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
        await deleteConversation(convo._id);
        // Đợi thẻ hội thoại và dialog gỡ khỏi DOM trước khi đặt focus dự phòng.
        requestAnimationFrame(() => document.getElementById("conversation-list")?.focus());
        toast.success("Đã xóa cuộc trò chuyện");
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
                <span className="grid size-10 place-items-center rounded-full bg-secondary text-secondary-foreground">
                    <Users className="size-[18px]" />
                </span>
            }
            subtitle={
                convo.lastMessage?.content || (convo.lastMessage ? "Tệp đính kèm" : `${convo.participants.length} thành viên`)
            }
            onDelete={() => setConfirmOpen(true)}
        
        />
        <ConfirmDialog
            returnFocus={() => document.getElementById(`conversation-options-${convo._id}`) ?? document.getElementById("conversation-list")}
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