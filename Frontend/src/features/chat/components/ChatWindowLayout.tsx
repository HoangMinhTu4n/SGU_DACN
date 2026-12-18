import { logger } from "@/shared/lib/logger";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { ChatWelcomeScreen } from "@/features/chat/components/ChatWelcomeScreen";
import { ChatWindowSkeleton } from "@/shared/components/skeleton/ChatWindowSkeleton";
import { SidebarInset } from "@/shared/ui/sidebar";
import { ChatWindowHeader } from "@/features/chat/components/ChatWindowHeader";
import { ChatWindowBody } from "@/features/chat/components/ChatWindowBody";
import { MessageInput, type MessageDraft } from "@/features/chat/components/MessageInput";
import { useEffect, useMemo, useState } from "react";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useFriendStore } from "@/features/friends/store/useFriendStore";

const emptyDraft: MessageDraft = { text: "", file: null, pending: false, error: "" };

const ChatWindowLayout = () => {
    const {activeConversationId, conversations, messagesLoading, markAsSeen } = useChatStore();
    const {user} = useAuthStore();
    const {friends, blockedUsers, blockedByUsers, getFriendList, getBlockedList} = useFriendStore();
    const [drafts, setDrafts] = useState<Record<string, MessageDraft>>({});

    const selectedConvo = useMemo(
        () => conversations.find((convo) => convo._id === activeConversationId) ?? null,
        [conversations, activeConversationId],
    );

    useEffect(() => {
        if(!selectedConvo){
            return;
        }

        const markSeen = async () => {
            try {
                await markAsSeen();
            } catch (error) {
                logger.error("Lỗi xảy ra khi gọi markAsSeen trong ChatWindowLayout", error);
            }
        }

        void markSeen();
    }, [markAsSeen, selectedConvo]);

    useEffect(() => {
        if (selectedConvo?.type !== "private") {
            return;
        }

        void getFriendList();
        void getBlockedList();
    }, [getFriendList, getBlockedList, selectedConvo?.type]);

    const canMessage = useMemo(() => {
        if (selectedConvo?.type !== "private") {
            return true;
        }

        if (!user) {
            return false;
        }

        const otherUserId = selectedConvo.participants.find((p) => p.user._id !== user._id)?.user._id;
        if (!otherUserId) {
            return false;
        }

        const isFriend = friends.some((friend) => friend._id === otherUserId);
        const isBlocked = blockedUsers.includes(otherUserId) || blockedByUsers.includes(otherUserId);

        return isFriend && !isBlocked;
    }, [blockedByUsers, blockedUsers, friends, selectedConvo, user]);
    
    if(!selectedConvo){
        return <ChatWelcomeScreen/>
    }

    if(messagesLoading){
        return <ChatWindowSkeleton />
    }

    return (
        <SidebarInset className="flex flex-col h-full flex-1 overflow-hidden rounded-sm shadow-md">
            {/* Header */}
            <ChatWindowHeader chat={selectedConvo} canCall={canMessage} />
            {/*Body  */}
            <div className="flex-1 overflow-y-auto bg-primary-foreground">
                <ChatWindowBody />
            </div>
            {/* Footer */}
            <MessageInput key={selectedConvo._id} selectedConvo={selectedConvo} canMessage={canMessage}
                draft={drafts[selectedConvo._id] ?? emptyDraft}
                updateDraft={(update) => setDrafts((previous) => ({
                    ...previous,
                    [selectedConvo._id]: update(previous[selectedConvo._id] ?? emptyDraft),
                }))} />
            
        </SidebarInset>
    );
}
export { ChatWindowLayout };
