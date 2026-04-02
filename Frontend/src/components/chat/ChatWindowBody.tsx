import { useChatStore } from "@/stores/useChatStore";
import { ChatWelcomeScreen } from "./ChatWelcomeScreen";
import { MessageItem } from "./MessageItem";


export const ChatWindowBody = () => {
    const {activeConversationId, conversations, messages: allMessages } = useChatStore();

    const messages = allMessages[activeConversationId!]?.items ?? [];

    const selectedConvo = conversations.find((convo) => convo._id === activeConversationId);

    if(!selectedConvo){
        return <ChatWelcomeScreen/>
    }

    if(!messages?.length){
        return(
            <div className="flex h-full item-center justify-center text-muted-foreground">Chưa có tin nhắn nào trong cuộc hội thoại này.</div>
        )
    }

    return (
        <div className="p-4 bg-primary-foreground h-full flex flex-col overflow-hidden">
            <div className="flex flex-col overflow-y-auto overflow-x-hidden beautiful-scrollbar">
                {
                    messages.map((msg, index) => (
                        <MessageItem
                            key={msg._id ?? index}
                            message={msg}
                            index={index}
                            messages={messages}
                            selectedConvo={selectedConvo}
                            lastMessageStatus="delivered"
                        />
                    ))
                }
            </div>
        </div> 
    )
}