import { cn, formatMessageTime } from "@/lib/utils";
import type { Conversation, Message, Participant } from "@/types/chat";
import { UserAvatar } from "./UserAvatar";
import { Card } from "../ui/card";
import { Badge } from "../ui/badge";
import { FileText, Phone, Video } from "lucide-react";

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


    
    const hasAttachment = Boolean(message.fileUrl);
    const isVideoAttachment = hasAttachment && message.type === "video";
    const isImageAttachment = hasAttachment && message.type === "image";
    const isGenericFileAttachment = hasAttachment && message.type === "file";
    const isVisualAttachment = isImageAttachment || isVideoAttachment;
    const shouldShowContent = !hasAttachment && Boolean(message.content);

    let callIcon = null;
    if (!hasAttachment && (message.type === "audio" || message.type === "video")) {
        callIcon = message.type === "video" ? (
            <div className="flex items-center bg-blue-500 w-8 h-8 rounded-full justify-center">
                <Video className="size-4 text-white" />
            </div>
        ) : (
            <div className="flex items-center bg-blue-500 w-8 h-8 rounded-full justify-center">
                <Phone className="size-4 text-white " />
            </div>
            
        );
    }

        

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
                <Card className={cn(
                    isVisualAttachment
                        ? "p-0 border-0 bg-transparent shadow-none"
                        : "p-3",
                    !isVisualAttachment && (message.isOwn ? "border-0 bg-chat-bubble-sent text-white" : "chat-bubble-received")
                )}>
                    <div className="flex flex-col">
                        {isImageAttachment && message.fileUrl && (
                            <div className="overflow-hidden rounded-xl border border-border/80 bg-transparent">
                                <img
                                    src={message.fileUrl}
                                    alt="Ảnh đính kèm"
                                    className="h-auto max-h-80 w-full max-w-[320px] object-cover md:max-w-105"
                                    loading="lazy"
                                />
                            </div>
                        )}

                        {isVideoAttachment && message.fileUrl && (
                            <div className="overflow-hidden rounded-xl border border-border/80 bg-transparent">
                                <video
                                    src={message.fileUrl}
                                    controls
                                    className="h-auto max-h-80 w-full max-w-[320px] md:max-w-105"
                                />
                            </div>
                        )}

                        {isGenericFileAttachment && message.fileUrl && (
                            <a
                                href={message.fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={cn(
                                    "inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm underline underline-offset-2",
                                    message.isOwn ? "bg-white/20" : "bg-primary/10"
                                )}
                            >
                                <FileText className="size-4" />
                                <span className="truncate max-w-48">Tệp đính kèm</span>
                            </a>
                        )}

                        <div className="flex items-center gap-2">
                        {callIcon}
                        {shouldShowContent && (
                            <p className="text-sm leading-relaxed wrap-break-word">{message.content}</p>
                        )}
                        </div>
                    </div>
                </Card>
                
                {/* status */}
                {message.isOwn && message._id === selectedConvo.lastMessage?._id && (
                    <Badge variant='outline' 
                    className={cn("text-xs px-1.5 py-0.5 h-4 border-0", lastMessageStatus === "seen" ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground")}>
                        {lastMessageStatus === "seen" ? "Đã xem" : "Đã gửi"}
                    </Badge>
                )}
            </div>
            </div>
        </>
        
        
    )
}