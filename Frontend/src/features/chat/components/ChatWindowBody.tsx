import { logger } from "@/shared/lib/logger";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { ChatWelcomeScreen } from "@/features/chat/components/ChatWelcomeScreen";
import { MessageItem } from "@/features/chat/components/MessageItem";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";
import type { User } from "@/shared/types/user";
import { OtherUserProfile } from "@/features/profile/components/OtherUserProfile";
import { messages as uiText } from "@/shared/lib/i18n";


export const ChatWindowBody = () => {
    const {activeConversationId, conversations, messages: allMessages, fetchMessages } = useChatStore();
    const [profileOpen, setProfileOpen] = useState(false);
    const [profileUser, setProfileUser] = useState<User | null>(null);

    const messages = useMemo(
        () => allMessages[activeConversationId!]?.items ?? [],
        [allMessages, activeConversationId],
    );

    const reverseMessages = useMemo(() => [...messages].reverse(), [messages]);

    const hasMore = allMessages[activeConversationId!]?.hasMore ?? false;   

    const selectedConvo = useMemo(
        () => conversations.find((convo) => convo._id === activeConversationId),
        [conversations, activeConversationId],
    );

    // ref
    const containerRef = useRef<HTMLDivElement>(null);
    const stickToBottomRef = useRef(true);

    // Trạng thái tin nhắn cuối được derive trực tiếp từ store, không cần effect + setState.
    const lastMessageStatus: "delivered" | "seen" =
        (selectedConvo?.seenby?.length ?? 0) > 0 ? "seen" : "delivered";

    // Khi đổi hội thoại: luôn mở ở cuối danh sách.
    useLayoutEffect(() => {
        stickToBottomRef.current = true;
        containerRef.current?.scrollTo({ top: 0 });
    }, [activeConversationId]);

    const fetchMoreMessages = async () => {
        if(!activeConversationId){
            return;
        }

        try {
            await fetchMessages(activeConversationId);
        } catch (error) {
            logger.error("Lỗi xảy ra khi fetch thêm tin nhắn", error);
        }
    }

    // Với flex-col-reverse, scrollTop ~ 0 tức là đang ở cuối danh sách.
    const handleScroll = () => {
        const container = containerRef.current;
        if (!container) return;

        stickToBottomRef.current = Math.abs(container.scrollTop) < 80;
    };

    // Chỉ tự xuống đáy khi người dùng đang ở cuối. Nếu đang đọc lịch sử
    // (infinite scroll) thì giữ nguyên vị trí, không giật lên đầu nữa.
    useLayoutEffect(() => {
        if (stickToBottomRef.current) {
            containerRef.current?.scrollTo({ top: 0 });
        }
    }, [messages.length]);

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
             className="h-full flex flex-col-reverse overflow-y-auto overflow-x-hidden beautiful-scrollbar px-3 py-4 sm:px-5">
                {hasMore && <button type="button" onClick={() => void fetchMoreMessages()}
                    className="my-2 shrink-0 rounded-lg p-2 text-sm text-primary underline">Tải tin nhắn cũ hơn</button>}
                {/* With the reversed list, this margin uses spare space below a short history. */}
                <div aria-hidden="true" className="mb-auto" />
                <InfiniteScroll
                    dataLength={messages.length}
                    next={fetchMoreMessages}
                    hasMore={hasMore}
                    scrollableTarget="scrollableDiv"
                    loader={<p>{uiText.common.loading}</p>}
                    inverse={true}
                    style={
                        {
                            display: "flex",
                            flexDirection: "column-reverse",
                            overflow: "visible",
                        }
                    }
                >
                    {
                        reverseMessages.map((msg, index) => (
                            <MessageItem
                                key={msg._id ?? index}
                                message={msg}
                                index={index}
                                messages={reverseMessages}
                                selectedConvo={selectedConvo}
                                lastMessageStatus={lastMessageStatus}
                                onAvatarClick={handleAvatarClick}
                            />
                        ))
                    }
                </InfiniteScroll>
            </div>
            <OtherUserProfile open={profileOpen} setOpen={setProfileOpen} user={profileUser} />
        </div> 
    )
}