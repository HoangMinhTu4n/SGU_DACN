import { useChatStore } from "@/stores/useChatStore";
import type { Conversation } from "@/types/chat"
import { SidebarTrigger } from "../ui/sidebar";
import { useAuthStore } from "@/stores/useAuthStore";
import { Separator } from "../ui/separator";
import { UserAvatar } from "./UserAvatar";
import { StatusBadge } from "./StatusBadge";
import { GroupChatAvatar } from "./GroupChatAvatar";
import { useSocketStore } from "@/stores/useSocketStore";

export const ChatWindowHeader = ({chat}: {chat?: Conversation}) => {
    const {onlineUsers} = useSocketStore();
    const {conversations, activeConversationId} = useChatStore();
    const {user} = useAuthStore();
    let otherUser = null;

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

            </div>

        </header>
    )
}