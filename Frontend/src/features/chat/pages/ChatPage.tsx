import { useEffect, useRef } from "react";
import { AppSidebar } from "@/app/components/AppSidebar";
import { ChatWindowLayout } from "@/features/chat/components/ChatWindowLayout";
import { IncomingCallDialog } from "@/features/call/components/IncomingCallDialog";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { cn } from "@/shared/lib/utils";

export const ChatPage = () => {
    const activeId = useChatStore((state) => state.activeConversationId);
    const hasActiveChat = useChatStore((state) => state.conversations.some((conversation) => conversation._id === activeId));

    const previousChat = useRef(hasActiveChat);

    useEffect(() => {
        if (previousChat.current !== hasActiveChat && window.matchMedia("(max-width: 1023px)").matches) {
            document.getElementById(hasActiveChat ? "chat-content" : "conversation-list")?.focus();
        }
        previousChat.current = hasActiveChat;
    }, [hasActiveChat]);

    useEffect(() => {
        useChatStore.getState().setChatActive(true);
        void useChatStore.getState().fetchConversations();
        return () => useChatStore.getState().setChatActive(false);
    }, []);

    return (
        <div className="flex h-dvh min-h-0 overflow-hidden bg-background text-foreground">
            <a href={hasActiveChat ? "#chat-content" : "#conversation-list"}
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-background focus:p-3 focus:text-foreground">
                Chuyển đến {hasActiveChat ? "nội dung hội thoại" : "danh sách hội thoại"}
            </a>
            <AppSidebar id="conversation-list" tabIndex={-1} className={cn(hasActiveChat && "hidden lg:flex")} />
            <main id="chat-content" tabIndex={-1} aria-label="Nội dung hội thoại" className={cn("min-w-0 flex-1 flex-col", hasActiveChat ? "flex" : "hidden lg:flex")}>
                <ChatWindowLayout />
            </main>
            <IncomingCallDialog />
        </div>
    );
};
