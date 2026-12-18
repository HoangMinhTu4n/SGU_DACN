import { logger } from "@/shared/lib/logger";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { ChatWelcomeScreen } from "@/features/chat/components/ChatWelcomeScreen";
import { ChatWindowHeader } from "@/features/chat/components/ChatWindowHeader";
import { ChatWindowBody } from "@/features/chat/components/ChatWindowBody";
import { MessageInput } from "@/features/chat/components/MessageInput";
import { useEffect, useMemo } from "react";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useFriendStore } from "@/features/friends/store/useFriendStore";

const ChatWindowLayout = () => {
    const {activeConversationId, conversations, messages, messagesLoading, markAsSeen } = useChatStore();
    const {user} = useAuthStore();
    const {friends, blockedUsers, blockedByUsers, getFriendList, getBlockedList} = useFriendStore();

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

    return (
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* Header */}
            <ChatWindowHeader chat={selectedConvo} canCall={canMessage} />
            {/*Body  */}
            <div className="min-h-0 flex-1 bg-muted/40">
                {messagesLoading && !messages[selectedConvo._id] ? (
                    <div className="grid h-full place-items-center text-sm text-muted-foreground" role="status">Đang tải tin nhắn...</div>
                ) : <ChatWindowBody />}
            </div>
            {/* Footer */}
            <MessageInput selectedConvo={selectedConvo} canMessage={canMessage} />
            
        </section>
    );
}
export { ChatWindowLayout };
