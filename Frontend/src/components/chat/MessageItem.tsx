import { cn, formatMessageTime } from "@/lib/utils";
import type { Conversation, Message, Participant } from "@/types/chat";
import { UserAvatar } from "./UserAvatar";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";

interface MessageItemProps {
    message: Message;
    index: number;
    messages: Message[];
    selectedConvo: Conversation;
    lastMessageStatus: "delivered" | "seen";
}

export const MessageItem = ({ message, index, messages, selectedConvo, lastMessageStatus }: MessageItemProps) => {
    const prev = index + 1 < messages.length ? messages[index + 1] : undefined;

    const isShowTime = index === 0 ||  
        new Date(message.createdAt).getTime() - new Date(prev?.createdAt || 0).getTime() > 5 * 60 * 1000;
    
    const isGroupBreak = isShowTime || message.senderId !== prev?.senderId;
        

    const participant = selectedConvo.participants.find((p: Participant) => p.user._id.toString() === message.senderId.toString());


    
    return (
        <>
            {/* time */}
            {isShowTime && (
                <span className="text-xs text-center text-muted-foreground px-1">
                    {formatMessageTime(new Date(message.createdAt))}
                </span>
            )}

            <div 
            className={cn("flex gap-2 message-bounce mt-1", message.isOwn ? "justify-end" : "justify-start")}>
            {/* avatar */}
            {!message.isOwn && (
                <div className="w-8">
                    {isGroupBreak && (
                        <UserAvatar type="chat" 
                        name={participant?.user.displayName || "JoyChat"} 
                        avatarUrl={participant?.user.avatarUrl || undefined} />
                    )}

                </div>
            )}
            {/* tin nhắn */}
            <div className={cn("max-w-xs lg:max-w-md space-y-1 flex flex-col", message.isOwn ? "items-end mr-1" : "items-start")}>
                <Card className={cn("p-3", message.isOwn ? "border-0 bg-chat-bubble-sent text-white" : "chat-bubble-received")}>
                    <p className="text-sm leading-relaxed break-words">{message.content}</p>
                </Card>
                
                {/* status */}
                {message.isOwn && message._id === selectedConvo.lastMessage?._id && (
                    <Badge variant='outline' 
                    className={cn("text-xs px-1.5 py-0.5 h-4 border-0", lastMessageStatus === "seen" ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground")}>
                        {lastMessageStatus}
                    </Badge>
                )}
            </div>
            </div>
        </>
        
        
    )
}