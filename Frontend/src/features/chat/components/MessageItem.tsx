import { cn, formatMessageTime } from "@/shared/lib/utils";
import { messages as uiText } from "@/shared/lib/i18n";
import type { Conversation, Message, Participant } from "@/shared/types/chat";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { Card } from "@/shared/ui/card";
import { Badge } from "@/shared/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { FileText, MoreVertical, Phone, Video } from "lucide-react";
import { useChatStore } from "@/features/chat/store/useChatStore";

interface MessageItemProps {
    message: Message;
    index: number;
    messages: Message[];
    selectedConvo: Conversation;
    lastMessageStatus: "delivered" | "seen";
    onAvatarClick?: (user: Participant["user"]) => void;
}

export const MessageItem = ({ message, index, messages, selectedConvo, lastMessageStatus, onAvatarClick }: MessageItemProps) => {
    const recallMessage = useChatStore((state) => state.recallMessage);
    const isCallSummary = useChatStore((state) => Boolean(state.callMessageIds[message._id]));
    const previousMessage = messages[index - 1];
    const sentAt = new Date(message.createdAt);
    const startsTimeSection = Boolean(previousMessage &&
        sentAt.getTime() - new Date(previousMessage.createdAt).getTime() > 5 * 60 * 1000);
    const startsGroup = startsTimeSection || message.senderId !== previousMessage?.senderId;
    const isLatest = index === messages.length - 1;
    const showReceipt = isLatest && message.isOwn && message._id === selectedConvo.lastMessage?._id;
        

    const participant = selectedConvo.participants.find((p: Participant) => p.user._id.toString() === message.senderId.toString());


    
    const isRecalled = Boolean(message.isRecalled);
    const hasAttachment = Boolean(message.fileUrl) && !isRecalled;
    const isVideoAttachment = hasAttachment && message.type === "video";
    const isImageAttachment = hasAttachment && message.type === "image";
    const isGenericFileAttachment = hasAttachment && message.type === "file";
    const isVisualAttachment = isImageAttachment || isVideoAttachment;
    const attachmentName = message.fileName || message.content || "Tệp đính kèm";
    const shouldShowContent = Boolean(message.content) && (!hasAttachment || Boolean(message.fileName && message.content !== message.fileName));

    const canRecall = message.isOwn && !isRecalled && !isCallSummary;

    let callIcon = null;
    if (!hasAttachment && !isRecalled && (message.type === "audio" || message.type === "video")) {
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
        <div className={cn(previousMessage && (startsGroup ? "mt-3" : "mt-1.5"))}>
            {startsTimeSection && (
                <time dateTime={message.createdAt} className="mb-2 block text-center text-xs text-muted-foreground">
                    {formatMessageTime(sentAt)}
                </time>
            )}

            <div className={cn("group flex items-start gap-2", message.isOwn ? "justify-end" : "justify-start")}>
            {/* avatar */}
            {!message.isOwn && (
                <div className="w-8 shrink-0">
                    {startsGroup && (
                        <button
                            type="button"
                            aria-label={`Xem hồ sơ ${participant?.user.displayName || "người gửi"}`}
                            disabled={!participant || !onAvatarClick}
                            onClick={() => participant?.user && onAvatarClick?.(participant.user)}
                            className="block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <UserAvatar type="chat" 
                            name={participant?.user.displayName || "JoyChat"} 
                            avatarUrl={participant?.user.avatarUrl || undefined} />
                        </button>
                    )}

                </div>
            )}
            {/* tin nhắn */}
            <div className={cn("min-w-0 max-w-[86%] lg:max-w-md space-y-1 flex flex-col", message.isOwn ? "items-end mr-1" : "items-start")}>
                {selectedConvo.type === "group" && !message.isOwn && startsGroup && participant && (
                    <span className="ml-1 text-xs font-medium text-muted-foreground">{participant.user.displayName}</span>
                )}
                <div className={cn("min-w-0 flex items-center gap-1", message.isOwn ? "justify-end" : "justify-start")}>
                    {canRecall && (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-100 transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:opacity-0 md:group-hover:opacity-100"
                                aria-label="Tùy chọn tin nhắn"
                            >
                                <MoreVertical className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" side="bottom">
                                <DropdownMenuItem
                                    onClick={() => void recallMessage(message._id, message.conversationId)}
                                >
                                    Thu hồi tin nhắn
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                    <Card className={cn(
                        isRecalled
                            ? "border border-dashed border-border/80 bg-muted/50 text-muted-foreground italic p-3"
                            : isVisualAttachment
                                ? "p-0 border-0 bg-transparent shadow-none"
                                : "min-w-0 px-3 py-2.5 shadow-none ring-0",
                        !isRecalled && !isVisualAttachment && (message.isOwn ? "border border-transparent bg-chat-bubble-sent text-chat-bubble-sent-fg" : "chat-bubble-received")
                    )}>
                        <div className="flex flex-col">
                        {isImageAttachment && message.fileUrl && (
                            <div className="overflow-hidden rounded-xl border border-border/80 bg-transparent">
                                <img
                                    src={message.fileUrl}
                                    alt={attachmentName}
                                    className="h-auto max-h-80 w-full max-w-[320px] object-cover md:max-w-105"
                                    loading="lazy"
                                />
                            </div>
                        )}

                        {isVideoAttachment && message.fileUrl && (
                            <div className="overflow-hidden rounded-xl border border-border/80 bg-transparent">
                                <video
                                    src={message.fileUrl}
                                    aria-label={attachmentName}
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
                                <span className="truncate max-w-48" title={attachmentName}>{attachmentName}</span>
                            </a>
                        )}

                        {isVisualAttachment && <span className="mt-1 max-w-72 truncate text-xs" title={attachmentName}>{attachmentName}</span>}
                        <div className="flex items-center gap-2">
                        {callIcon}
                        {shouldShowContent && (
                            <p className={cn("text-sm leading-relaxed whitespace-pre-wrap wrap-break-word", isRecalled && "italic")}>{message.content}</p>
                        )}
                        </div>
                    </div>
                </Card>
                </div>
                
                {isLatest && (
                    <div className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                        <time dateTime={message.createdAt}>{formatMessageTime(sentAt)}</time>
                        {showReceipt && (
                            <Badge variant="outline" className={cn("h-4 border-0 px-1.5 py-0.5 text-xs",
                                lastMessageStatus === "seen" ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground")}>
                                {lastMessageStatus === "seen" ? uiText.common.seen : uiText.common.sent}
                            </Badge>
                        )}
                    </div>
                )}
            </div>
            </div>
        </div>
        
        
    )
}