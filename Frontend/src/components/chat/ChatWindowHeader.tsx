import { useChatStore } from "@/stores/useChatStore";
import type { Conversation } from "@/types/chat"
import { SidebarTrigger } from "../ui/sidebar";
import { useAuthStore } from "@/stores/useAuthStore";
import { Separator } from "../ui/separator";
import { UserAvatar } from "./UserAvatar";
import { StatusBadge } from "./StatusBadge";
import { GroupChatAvatar } from "./GroupChatAvatar";
import { useSocketStore } from "@/stores/useSocketStore";
import { Button } from "../ui/button";
import { MoreHorizontal, Phone, UserMinus, UserPlus, Video } from "lucide-react";
import { openCallWindow } from "@/lib/callWindow";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { useState } from "react";
import { AddGroupMemberModal } from "./AddGroupMemberModal";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export const ChatWindowHeader = ({chat, canCall = true}: {chat?: Conversation; canCall?: boolean}) => {
    const {onlineUsers} = useSocketStore();
    const {conversations, activeConversationId, leaveGroup} = useChatStore();
    const {user} = useAuthStore();
    let otherUser = null;
    const [openAddMember, setOpenAddMember] = useState(false);
    const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);

    const handleOpenCallWindow = (type: "audio" | "video") => {
        if (!chat?._id || !canCall) {
            return;
        }

        const params = new URLSearchParams({
            conversationId: chat._id,
            type,
            direction: "outgoing",
        });

        openCallWindow(`call?${params.toString()}`);
    };

    chat = chat ?? conversations.find((convo) => convo._id === activeConversationId);

    if (!chat) {
        return <header className="md:hidden sticky top-0 z-10 flex items-center gap-2 px-4 py-2 w-full">
            <SidebarTrigger className="-ml-1 text-foreground"/>
        </header>
    }

    if(chat.type === "private"){
        const otherUsers = chat.participants.filter((p) => p.user._id !== user?._id);
        otherUser = otherUsers.length > 0 ? otherUsers[0] : null;
        if(!user || !otherUser){
            return;
        }
    }

    // console.log("otherUser", otherUser);

    return (
        <header className="sticky top-0 z-10 px-4 py-2 flex items-center bg-background">
            <div className="flex items-center ">
                <SidebarTrigger className="-ml-1 text-foreground"/>
                <Separator
                    orientation="vertical"
                    className="mr-2 w-px data-[orientation=vertical]:h-4 ml-2"
                />
            </div>

            <div className="p-2 w-full flex items-center gap-3">
                {/* avatar */}
                <div className="relative">
                    {
                        chat.type === "private" ? (
                            <>
                                <UserAvatar type={"sidebar" } 
                                name={otherUser?.user.displayName || "JoyChat"} 
                                avatarUrl={otherUser?.user.avatarUrl || undefined} 
                                />
                                <StatusBadge status={onlineUsers.includes(otherUser?.user._id ?? "") ? "online" : "offline"} />
                            </>
                        ) : (
                            <GroupChatAvatar
                                participants={chat.participants}
                                type={"sidebar"}
                            />
                        )
                    }
                </div>
                {/* name */}
                <h2 className="font-semibold text-foreground">
                    {chat.type === "private" ? otherUser?.user.displayName : chat.group?.name}
                </h2>

                <div className="ml-auto flex items-center gap-2">
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Call audio"
                        onClick={() => handleOpenCallWindow("audio")}
                        disabled={!canCall}
                    >
                        <Phone className="size-4" />
                    </Button>
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        aria-label="Call video"
                        onClick={() => handleOpenCallWindow("video")}
                        disabled={!canCall}
                    >
                        <Video className="size-4" />
                    </Button>
                    {chat.type === "group" && (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                type="button"
                                aria-label="Tùy chọn nhóm"
                                className="inline-flex size-8 items-center justify-center rounded-md hover:bg-muted/60 transition-smooth"
                            >
                                <MoreHorizontal className="size-4 rotate-90" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-fit min-w-40">
                                <DropdownMenuItem
                                    onClick={() => setOpenAddMember(true)}
                                    className="whitespace-nowrap"
                                >
                                    <UserPlus className="size-4 mr-2" />
                                    Thêm thành viên
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                    variant="destructive"
                                    onClick={() => setConfirmLeaveOpen(true)}
                                    className="whitespace-nowrap"
                                >
                                    <UserMinus className="size-4 mr-2" />
                                    Rời nhóm
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>

            </div>

            {chat.type === "group" && (
                <>
                    <AddGroupMemberModal
                        chat={chat}
                        open={openAddMember}
                        onOpenChange={setOpenAddMember}
                    />
                    <ConfirmDialog
                        open={confirmLeaveOpen}
                        onOpenChange={setConfirmLeaveOpen}
                        title="Rời nhóm"
                        description="Bạn sẽ không còn xem được tin nhắn của nhóm này nữa."
                        confirmLabel="Rời nhóm"
                        destructive
                        onConfirm={async () => {
                            if (chat._id) await leaveGroup(chat._id);
                        }}
                    />
                </>
            )}

        </header>
    )
}