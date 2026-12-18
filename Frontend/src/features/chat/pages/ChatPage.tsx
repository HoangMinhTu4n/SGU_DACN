import { useEffect } from "react";
import { AppSidebar } from "@/app/components/AppSidebar";
import { ChatWindowLayout } from "@/features/chat/components/ChatWindowLayout";
import { IncomingCallDialog } from "@/features/call/components/IncomingCallDialog";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { cn } from "@/shared/lib/utils";

export const ChatPage = () => {
    const activeId = useChatStore((state) => state.activeConversationId);
    const hasActiveChat = useChatStore((state) => state.conversations.some((conversation) => conversation._id === activeId));

    useEffect(() => {
        useChatStore.getState().setChatActive(true);
        void useChatStore.getState().fetchConversations();
        return () => useChatStore.getState().setChatActive(false);
    }, []);

    return (
        <div className="flex h-dvh min-h-0 overflow-hidden bg-background text-foreground">
            <AppSidebar className={cn(hasActiveChat && "hidden lg:flex")} />
            <main className={cn("min-w-0 flex-1 flex-col", hasActiveChat ? "flex" : "hidden lg:flex")}>
                <ChatWindowLayout />
            </main>
            <IncomingCallDialog />
        </div>
    );
};
