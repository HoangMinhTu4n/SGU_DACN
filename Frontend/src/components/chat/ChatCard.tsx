import type React from "react";
import { Card } from "../ui/card";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { formatOnlineTime, cn } from "@/lib/utils";
import { MoreHorizontal, Trash2 } from "lucide-react";

interface ChatCardProps {
    convoId: string;
    name:   string;
    timestamp?: Date;
    isActive: boolean;
    onSelect: (id: string) => void;
    unreadCount?: number;
    leftSection: React.ReactNode; // avatar hoặc icon
    subtitle: React.ReactNode; //tin nhắn cuối hoặc số lượng người tham gia
    onDelete?: () => void;
}

export const ChatCard = ({ convoId, name, timestamp, isActive, onSelect, unreadCount, leftSection, subtitle, onDelete }: ChatCardProps) => {
    return (
    <Card key={convoId} className={cn("group border-none p-3 cursor-pointer transition-smooth glass hover:bg-muted/30", isActive && "ring-2 ring-primary/50 bg-linear-to-tr from-primary-glow/10 to-primary-foreground")} onClick={()=> onSelect(convoId)}>
            <div className="flex items-center gap-3">
                <div className="relative">{leftSection}</div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                        <h3 className={cn("font-semibold text-sm truncate", unreadCount && unreadCount > 0 && "text-foreground")}>{name}</h3>
                        <span className="text-xs text-muted-foreground">{timestamp ? formatOnlineTime(timestamp) : ""}</span>
                    </div>

                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1 flex-1 min-w-0">{subtitle}</div>
                        {onDelete ? (
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-smooth hover:text-foreground group-hover:opacity-100"
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    <MoreHorizontal className="size-4" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    align="end"
                                    className="min-w-48 w-auto"
                                    onClick={(event) => event.stopPropagation()}
                                >
                                    <DropdownMenuItem
                                        className="text-destructive focus:text-destructive"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            onDelete();
                                        }}
                                    >
                                        <Trash2 className="size-4" />
                                        Xóa cuộc trò chuyện
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        ) : (
                            <MoreHorizontal className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 hover:size-5 transition-smooth" />
                        )}
                    </div>
                </div>
            </div>
        </Card>
    )
};