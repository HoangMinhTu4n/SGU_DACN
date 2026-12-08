import { useEffect } from "react";
import { AppSidebar } from "@/app/components/AppSidebar";
import { SidebarProvider } from "@/shared/ui/sidebar";
import { ChatWindowLayout } from "@/features/chat/components/ChatWindowLayout";
import { IncomingCallDialog } from "@/features/call/components/IncomingCallDialog";
import { useChatStore } from "@/features/chat/store/useChatStore";

export const ChatPage = () => {
    useEffect(() => {
        useChatStore.getState().setChatActive(true);
        return () => useChatStore.getState().setChatActive(false);
    }, []);

    return (
        <SidebarProvider>
            <AppSidebar />
            <div className="flex h-screen w-full p-2">
                {/* Chat content goes here */}
                <ChatWindowLayout />
            </div>
            <IncomingCallDialog />
        </SidebarProvider>
    );
};
