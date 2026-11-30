import { logger } from "@/lib/logger";
import { useChatStore } from "@/stores/useChatStore";
import { ChatWelcomeScreen } from "./ChatWelcomeScreen";
import { ChatWindowSkeleton } from "../skeleton/ChatWindowSkeleton";
import { SidebarInset } from "../ui/sidebar";
import { ChatWindowHeader } from "./ChatWindowHeader";
import { ChatWindowBody } from "./ChatWindowBody";
import { MessageInput } from "./MessageInput";
import { useEffect, useMemo } from "react";
import { useAuthStore } from "@/stores/useAuthStore";
import { useFriendStore } from "@/stores/useFriendStore";

const ChatWindowLayout = () => {
    const {activeConversationId, conversations, messagesLoading, markAsSeen } = useChatStore();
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

        markSeen();
    }, [markAsSeen, selectedConvo]);

    useEffect(() => {
        if (selectedConvo?.type !== "private") {
            return;
        }

        getFriendList();
        getBlockedList();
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
            <MessageInput selectedConvo={selectedConvo} canMessage={canMessage} />
            
        </SidebarInset>
    );
}
export default ChatWindowLayout