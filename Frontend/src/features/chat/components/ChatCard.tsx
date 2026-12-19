import type { ReactNode } from "react";
import { MoreHorizontal, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { cn } from "@/shared/lib/utils";

interface ChatCardProps {
    convoId: string;
    name: string;
    timestamp?: Date | undefined;
    isActive: boolean;
    onSelect: (id: string) => void;
    unreadCount?: number;
    leftSection: ReactNode;
    subtitle: ReactNode;
    onDelete?: () => void;
}

const timeFormat = new Intl.DateTimeFormat("vi", { hour: "2-digit", minute: "2-digit" });
const dateFormat = new Intl.DateTimeFormat("vi", { day: "2-digit", month: "2-digit" });

export const ChatCard = ({ convoId, name, timestamp, isActive, onSelect, unreadCount = 0, leftSection, subtitle, onDelete }: ChatCardProps) => (
    <div className={cn("group relative rounded-xl transition-colors hover:bg-muted", isActive && "bg-secondary hover:bg-secondary")}>
        <button type="button" aria-current={isActive ? "true" : undefined}
            aria-label={unreadCount > 0 ? `${name}, ${unreadCount} tin chưa đọc` : name}
            onClick={() => onSelect(convoId)}
            className="grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-2.5 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
            <span className="relative row-span-2">{leftSection}</span>
            <span className="truncate self-end text-sm font-semibold">{name}</span>
            <span className="self-end whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                {timestamp && (timestamp.toDateString() === new Date().toDateString() ? timeFormat : dateFormat).format(timestamp)}
            </span>
            <span className="min-w-0 truncate self-start text-sm text-muted-foreground">{subtitle}</span>
            <span className={cn("flex min-w-8 justify-end self-start", onDelete && "pointer-coarse:pr-8")}>
                {unreadCount > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] leading-[18px] text-primary-foreground">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </span>
        </button>
        {onDelete && (
            <DropdownMenu>
                <DropdownMenuTrigger id={`conversation-options-${convoId}`} aria-label={`Tùy chọn hội thoại ${name}`}
                    className="absolute right-1.5 bottom-1 inline-flex size-8 items-center justify-center rounded-lg bg-muted/75 opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100 pointer-coarse:opacity-100">
                    <MoreHorizontal className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem variant="destructive" onClick={onDelete}><Trash2 />Xóa khỏi danh sách của tôi</DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        )}
    </div>
);
