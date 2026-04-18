import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import ChatWindowLayout from "@/components/chat/ChatWindowLayout";
import { IncomingCallDialog } from "@/components/call/IncomingCallDialog";

export const ChatPage = () => {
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