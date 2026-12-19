import { logger } from "@/shared/lib/logger";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { ChatWelcomeScreen } from "@/features/chat/components/ChatWelcomeScreen";
import { MessageItem } from "@/features/chat/components/MessageItem";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { User } from "@/shared/types/user";
import { OtherUserProfile } from "@/features/profile/components/OtherUserProfile";


export const ChatWindowBody = () => {
    const {activeConversationId, conversations, messages: allMessages, fetchMessages } = useChatStore();
    const [profileOpen, setProfileOpen] = useState(false);
    const [profileUser, setProfileUser] = useState<User | null>(null);

    const messages = useMemo(
        () => allMessages[activeConversationId!]?.items ?? [],
        [allMessages, activeConversationId],
    );


    const hasMore = allMessages[activeConversationId!]?.hasMore ?? false;   

    const selectedConvo = useMemo(
        () => conversations.find((convo) => convo._id === activeConversationId),
        [conversations, activeConversationId],
    );

    // ref
    const containerRef = useRef<HTMLDivElement>(null);
    const stickToBottomRef = useRef(true);
    const fetchingRef = useRef(false);
    const previousLayoutRef = useRef<{ conversationId: string; firstId: string; height: number } | null>(null);

    // Trạng thái tin nhắn cuối được derive trực tiếp từ store, không cần effect + setState.
    const lastMessageStatus: "delivered" | "seen" =
        (selectedConvo?.seenby?.length ?? 0) > 0 ? "seen" : "delivered";

    const fetchMoreMessages = async () => {
        if(!activeConversationId || fetchingRef.current || !hasMore){
            return;
        }

        if (containerRef.current && previousLayoutRef.current?.conversationId === activeConversationId) {
            previousLayoutRef.current.height = containerRef.current.scrollHeight;
        }
        fetchingRef.current = true;
        try {
            await fetchMessages(activeConversationId);
        } catch (error) {
            logger.error("Lỗi xảy ra khi fetch thêm tin nhắn", error);
        } finally {
            fetchingRef.current = false;
        }
    }

    const handleScroll = () => {
        const container = containerRef.current;
        if (!container) return;
        stickToBottomRef.current = container.scrollHeight - container.clientHeight - container.scrollTop < 80;
        if (container.scrollTop < 80) void fetchMoreMessages();
    };

    useLayoutEffect(() => {
        const container = containerRef.current;
        if (!container || !activeConversationId) {
            previousLayoutRef.current = null;
            return;
        }
        const previous = previousLayoutRef.current;
        const firstId = messages[0]?._id ?? "";
        if (!previous || previous.conversationId !== activeConversationId) {
            container.scrollTop = container.scrollHeight;
            stickToBottomRef.current = true;
        } else if (firstId !== previous.firstId) {
            // Bù chiều cao trang vừa chèn để giữ nguyên tin đang đọc.
            container.scrollTop += container.scrollHeight - previous.height;
        } else if (stickToBottomRef.current) {
            container.scrollTop = container.scrollHeight;
        }
        previousLayoutRef.current = { conversationId: activeConversationId, firstId, height: container.scrollHeight };
    }, [messages, activeConversationId, hasMore]);

    const handleAvatarClick = (user: User) => {
        setProfileUser(user);
        setProfileOpen(true);
    };

    if(!selectedConvo){
        return <ChatWelcomeScreen/>
    }

    if(!messages?.length){
        return(
            <div className="flex h-full items-center justify-center text-muted-foreground">Chưa có tin nhắn nào trong cuộc hội thoại này.</div>
        )
    }

    return (
        <div className="h-full overflow-hidden">
            <div id="scrollableDiv" tabIndex={0} role="region" aria-label="Lịch sử tin nhắn" ref={containerRef} onScroll={handleScroll}
             style={{ overflowAnchor: "none" }}
             className="h-full overflow-y-auto overflow-x-hidden beautiful-scrollbar px-3 py-4 sm:px-5">
                {hasMore && <button type="button" onClick={() => void fetchMoreMessages()}
                    className="my-2 shrink-0 rounded-lg p-2 text-sm text-primary underline">Tải tin nhắn cũ hơn</button>}
                {messages.map((msg, index) => (
                    <MessageItem
                        key={msg._id ?? index}
                        message={msg}
                        index={index}
                        messages={messages}
                        selectedConvo={selectedConvo}
                        lastMessageStatus={lastMessageStatus}
                        onAvatarClick={handleAvatarClick}
                    />
                ))}
            </div>
            <OtherUserProfile open={profileOpen} setOpen={setProfileOpen} user={profileUser} />
        </div> 
    )
}
