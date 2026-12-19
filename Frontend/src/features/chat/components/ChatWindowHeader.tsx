import { useRef, useState } from "react";
import { ArrowLeft, MoreHorizontal, Phone, UserMinus, UserPlus, Users, Video } from "lucide-react";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useSocketStore } from "@/app/store/useSocketStore";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { StatusBadge } from "@/features/chat/components/StatusBadge";
import { AddGroupMemberModal } from "@/features/chat/components/AddGroupMemberModal";
import { OtherUserProfile } from "@/features/profile/components/OtherUserProfile";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { openCallWindow } from "@/shared/lib/callWindow";
import type { Conversation } from "@/shared/types/chat";

export const ChatWindowHeader = ({ chat, canCall }: { chat: Conversation; canCall: boolean }) => {
    const onlineUsers = useSocketStore((state) => state.onlineUsers);
    const user = useAuthStore((state) => state.user);
    const setActiveConversation = useChatStore((state) => state.setActiveConversation);
    const leaveGroup = useChatStore((state) => state.leaveGroup);
    const groupMenuRef = useRef<HTMLButtonElement>(null);
    const [addMemberOpen, setAddMemberOpen] = useState(false);
    const [leaveOpen, setLeaveOpen] = useState(false);
    const [detailsOpen, setDetailsOpen] = useState(false);
    const isGroup = chat.type === "group";
    const contact = isGroup ? undefined : chat.participants.find(({ user: member }) => member._id !== user?._id)?.user;
    const title = isGroup ? chat.group?.name || "Nhóm chat" : contact?.displayName || "Hội thoại";
    const online = Boolean(contact && onlineUsers.includes(contact._id));

    const handleLeaveGroup = async () => {
        await leaveGroup(chat._id);
        // Đặt focus sau khi header và hộp xác nhận của nhóm được gỡ khỏi DOM.
        requestAnimationFrame(() => document.getElementById("conversation-list")?.focus());
    };

    const call = (type: "audio" | "video") => {
        if (!canCall) return;
        const params = new URLSearchParams({ conversationId: chat._id, type, direction: "outgoing" });
        openCallWindow(`call?${params}`);
    };

    return (
        <header className="flex min-h-16 shrink-0 items-center gap-1 border-b border-border bg-background px-2 sm:gap-3 sm:px-5">
            <Button type="button" variant="ghost" size="icon-lg" className="lg:hidden"
                onClick={() => setActiveConversation(null)} aria-label="Quay lại danh sách hội thoại">
                <ArrowLeft />
            </Button>
            <button type="button" onClick={() => setDetailsOpen(true)} disabled={!isGroup && !contact}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1 text-left focus-visible:outline-2 focus-visible:outline-ring">
                <span className="relative hidden shrink-0 sm:block">
                    {isGroup ? (
                        <span className="grid size-10 place-items-center rounded-full bg-secondary text-secondary-foreground">
                            <Users className="size-[18px]" />
                        </span>
                    ) : (
                        <>
                            <UserAvatar type="sidebar" className="size-10" name={title} avatarUrl={contact?.avatarUrl} />
                            <StatusBadge status={online ? "online" : "offline"} />
                        </>
                    )}
                </span>
                <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold sm:text-base" title={title}>{title}</span>
                    <span className="block truncate text-xs leading-5 text-muted-foreground">
                        {isGroup ? `${chat.participants.length} thành viên` : online ? "Đang hoạt động" : "Ngoại tuyến"}
                    </span>
                </span>
            </button>
            <div className="flex shrink-0 items-center">
                <Button type="button" size="icon-lg" variant="ghost" aria-label="Gọi thoại" title="Gọi thoại" disabled={!canCall} onClick={() => call("audio")}>
                    <Phone />
                </Button>
                <Button type="button" size="icon-lg" variant="ghost" aria-label="Gọi video" title="Gọi video" disabled={!canCall} onClick={() => call("video")}>
                    <Video />
                </Button>
                {isGroup && (
                    <DropdownMenu>
                        <DropdownMenuTrigger ref={groupMenuRef} render={<Button type="button" variant="ghost" size="icon-lg" />} aria-label="Tùy chọn nhóm">
                            <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setAddMemberOpen(true)}><UserPlus />Thêm thành viên</DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onClick={() => setLeaveOpen(true)}><UserMinus />Rời nhóm</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>

            {isGroup ? (
                <>
                    <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
                        <DialogContent className="max-h-[min(38rem,calc(100dvh-2rem))] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle className="break-words pr-8">{title}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-2">
                                {chat.participants.map((member) => (
                                    <div key={member.user._id} className="flex items-center gap-3 rounded-lg bg-muted px-3 py-2">
                                        <UserAvatar type="chat" name={member.user.displayName} avatarUrl={member.user.avatarUrl} />
                                        <span className="min-w-0 flex-1 truncate">{member.user.displayName}</span>
                                        {member.role === "admin" && <span className="text-xs text-muted-foreground">Quản trị viên</span>}
                                    </div>
                                ))}
                            </div>
                        </DialogContent>
                    </Dialog>
                    <AddGroupMemberModal returnFocus={groupMenuRef} chat={chat} open={addMemberOpen} onOpenChange={setAddMemberOpen} />
                    <ConfirmDialog returnFocus={groupMenuRef} open={leaveOpen} onOpenChange={setLeaveOpen} title="Rời nhóm"
                        description="Bạn sẽ không còn xem được tin nhắn của nhóm này nữa."
                        confirmLabel="Rời nhóm" destructive onConfirm={handleLeaveGroup} />
                </>
            ) : <OtherUserProfile user={contact ?? null} open={detailsOpen} setOpen={setDetailsOpen} />}
        </header>
    );
};
