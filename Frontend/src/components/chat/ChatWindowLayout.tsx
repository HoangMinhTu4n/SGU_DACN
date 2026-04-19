import { useChatStore } from "@/stores/useChatStore";
import { ChatWelcomeScreen } from "./ChatWelcomeScreen";
import { ChatWindowSkeleton } from "../skeleton/ChatWindowSkeleton";
import { SidebarInset } from "../ui/sidebar";
import { ChatWindowHeader } from "./ChatWindowHeader";
import { ChatWindowBody } from "./ChatWindowBody";
import { MessageInput } from "./MessageInput";
import { useEffect } from "react";

const ChatWindowLayout = () => {
    const {activeConversationId, conversations, messagesLoading, messages, markAsSeen } = useChatStore();

    const selectedConvo = conversations.find((convo) => convo._id === activeConversationId) ?? null;

    useEffect(() => {
        if(!selectedConvo){
            return;
        }

        const markSeen = async () => {
            try {
                await markAsSeen();
            } catch (error) {
                console.error("Lỗi xảy ra khi gọi markAsSeen trong ChatWindowLayout", error);
            }
        }

        markSeen();
    }, [markAsSeen, selectedConvo]);
    
    if(!selectedConvo){
        return <ChatWelcomeScreen/>
    }

    if(messagesLoading){
        return <ChatWindowSkeleton />
    }

    return (
        <SidebarInset className="flex flex-col h-full flex-1 overflow-hidden rounded-sm shadow-md">
            {/* Header */}
            <ChatWindowHeader chat={selectedConvo} />
            {/*Body  */}
            <div className="flex-1 overflow-y-auto bg-primary-foreground">
                <ChatWindowBody />
            </div>
            {/* Footer */}
            <MessageInput selectedConvo={selectedConvo} />
            
        </SidebarInset>
    );
}
export default ChatWindowLayout