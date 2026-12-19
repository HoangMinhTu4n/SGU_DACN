import { useState, type ComponentProps } from "react";
import { Bell, MessagesSquare, Search } from "lucide-react";
import { NavUser } from "@/app/components/NavUser";
import { ThemeToggle } from "@/shared/components/ThemeToggle";
import { CreateNewChat } from "@/features/chat/components/CreateNewChat";
import { NewGroupChatModal } from "@/features/chat/components/NewGroupChatModal";
import { AddFriendModal } from "@/features/friends/components/addFriend/AddFriendModal";
import { DirectMessageCard } from "@/features/chat/components/DirectMessageCard";
import { GroupChatCard } from "@/features/chat/components/GroupChatCard";
import { LoadMoreConversations } from "@/features/chat/components/LoadMoreConversations";
import { FriendRequestDialog } from "@/features/friends/components/friendRequest/FriendRequestDialog";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { ConversationSkeleton } from "@/shared/components/skeleton/ConversationSkeleton";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { cn } from "@/shared/lib/utils";

const filters = [
    { value: "all", label: "Tất cả" },
    { value: "unread", label: "Chưa đọc" },
    { value: "group", label: "Nhóm" },
] as const;

const normalize = (text: string) => text.toLocaleLowerCase("vi").normalize("NFD")
    .replace(/\p{Diacritic}/gu, "").replaceAll("đ", "d").trim();

export function AppSidebar({ className, ...props }: ComponentProps<"aside">) {
    const user = useAuthStore((state) => state.user);
    const receivedList = useFriendStore((state) => state.receivedList);
    const conversations = useChatStore((state) => state.conversations);
    const loading = useChatStore((state) => state.convoLoading);
    const [filter, setFilter] = useState<(typeof filters)[number]["value"]>("all");
    const [query, setQuery] = useState("");
    const [requestsOpen, setRequestsOpen] = useState(false);
    const [friendSearchOpen, setFriendSearchOpen] = useState(false);
    const term = normalize(query);

    const visibleConversations = conversations.filter((conversation) => {
        if (filter === "group" && conversation.type !== "group") return false;
        if (filter === "unread" && !(user && conversation.unreadCount?.[user._id] > 0)) return false;
        if (!term) return true;
        if (conversation.type === "group") return normalize(conversation.group?.name ?? "").includes(term);
        const contact = conversation.participants.find((participant) => participant.user._id !== user?._id)?.user;
        return Boolean(contact && normalize(`${contact.displayName} ${contact.username ?? ""}`).includes(term));
    });

    return (
        <aside aria-label="Danh sách hội thoại"
            className={cn("flex min-h-0 w-full shrink-0 flex-col bg-background lg:w-80 lg:border-r lg:border-border", className)}
            {...props}>
            <div className="space-y-5 px-4 pt-5 sm:px-5">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 font-semibold tracking-tight">
                        <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
                            <MessagesSquare className="size-4" />
                        </span>
                        JoyChat
                    </div>
                    <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon-lg" className="relative" type="button" onClick={() => setRequestsOpen(true)}
                            aria-label={receivedList.length ? `Lời mời kết bạn, ${receivedList.length} chưa xử lý` : "Lời mời kết bạn"} title="Lời mời kết bạn">
                            <Bell className="size-[18px]" />
                            {receivedList.length > 0 && <span aria-hidden="true" className="absolute top-0.5 right-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] leading-4 text-primary-foreground">{receivedList.length > 99 ? "99+" : receivedList.length}</span>}
                        </Button>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                    <h1 className="text-2xl font-semibold tracking-tight">Hội thoại</h1>
                    <div className="flex items-center gap-1">
                        <AddFriendModal open={friendSearchOpen} onOpenChange={setFriendSearchOpen} />
                        <NewGroupChatModal />
                        <CreateNewChat />
                    </div>
                </div>

                <div className="relative">
                    <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input type="search" aria-label="Tìm hội thoại" placeholder="Tìm hội thoại"
                        className="h-10 rounded-xl bg-muted/60 pl-9"
                        value={query} onChange={(event) => setQuery(event.target.value)} />
                </div>
                <div className="flex gap-1.5" role="group" aria-label="Lọc hội thoại">
                    {filters.map(({ value, label }) => (
                        <Button key={value} variant={filter === value ? "secondary" : "ghost"} size="sm" type="button"
                            className="rounded-lg" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                            {label}
                        </Button>
                    ))}
                </div>
            </div>

            <div className="beautiful-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto px-2 py-3 sm:px-3">
                {loading ? <ConversationSkeleton /> : visibleConversations.map((conversation) =>
                    conversation.type === "group"
                        ? <GroupChatCard key={conversation._id} convo={conversation} />
                        : <DirectMessageCard key={conversation._id} convo={conversation} />
                )}
                {!loading && visibleConversations.length === 0 && (
                    <div className="mx-2 mt-3 rounded-xl bg-muted/60 px-4 py-5">
                        <p className="text-sm font-medium">
                            {term ? "Không tìm thấy hội thoại đã tải" : filter === "unread" ? "Không có tin chưa đọc trong danh sách" : filter === "group" ? "Chưa có nhóm trong danh sách" : "Chưa có hội thoại"}
                        </p>
                        {!term && filter === "all" && (
                            <>
                                <p className="mt-1.5 text-sm text-muted-foreground">Tìm bạn để bắt đầu cuộc trò chuyện.</p>
                                <Button type="button" className="mt-3" onClick={() => setFriendSearchOpen(true)}>Tìm bạn</Button>
                            </>
                        )}
                    </div>
                )}
                {!loading && <LoadMoreConversations />}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                {user && <NavUser user={user} />}
                <ThemeToggle compact />
            </div>
            <FriendRequestDialog open={requestsOpen} setOpen={setRequestsOpen} />
        </aside>
    );
}
