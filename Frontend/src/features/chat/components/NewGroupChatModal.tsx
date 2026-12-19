import { logger } from "@/shared/lib/logger";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { UserPlus, Users } from "lucide-react";
import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import type { Friend } from "@/shared/types/user";
import { InviteSuggestionList } from "@/features/chat/components/InviteSuggestionList";
import { SelectedUsersList } from "@/features/chat/components/SelectedUsersList";
import { toast } from "sonner";
import { useChatStore } from "@/features/chat/store/useChatStore";

export const NewGroupChatModal = () => {
    const inviteRef = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [groupName, setGroupName] = useState("");
    const [search, setSearch] = useState("");
    const { friends, getFriendList } = useFriendStore();
    const [invitedUsers, setInvitedUsers] = useState<Friend[]>([]);
    const { createConversation, loading } = useChatStore();

    const handleGetFriends = async () => {
        // logger.log("Đang lấy danh sách bạn bè...");
        await getFriendList();
    };

    let filteredFriends: Friend[] = [];

    // logger.log("Danh sách bạn bè:", friends);

    const handleSelectFriend = (friend: Friend) => {
        setInvitedUsers([...invitedUsers, friend]);
        setSearch("");
        inviteRef.current?.focus();
    };

    const handleRemoveFriend = (user: Friend) => {
        setInvitedUsers(invitedUsers.filter((u) => u._id !== user._id));
        inviteRef.current?.focus();
    }

    const handleSubmit = async (e: React.FormEvent) => {
        try {
            e.preventDefault();
            if(invitedUsers.length === 0){
                toast.warning("Bạn phải mời ít nhất 1 người vào nhóm");
                return;
            }

            await createConversation(
               "group",
                groupName,
                invitedUsers.map((user) => user._id)
            );
            setGroupName("");
            setSearch("");
            setInvitedUsers([]);
            setOpen(false);
        } catch (error) {
            logger.error("Lỗi khi tạo nhóm chat trong newgroupchatModal", error);
        }
    };


    if(friends){
        const term = search.trim().toLowerCase().replace(/^@/, "");
        filteredFriends = friends.filter((friend) =>
            ((friend.displayName ?? "").toLowerCase().includes(term) || friend.username.toLowerCase().includes(term)) &&
            !invitedUsers.some((user) => user._id === friend._id),
        );
    }
    

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (nextOpen) void handleGetFriends();
        }}>
            <DialogTrigger render={<Button type="button" variant="ghost" size="icon-lg" />} aria-label="Tạo nhóm mới" title="Tạo nhóm mới">
                <Users />
            </DialogTrigger>

            <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto sm:max-w-106.25 border-none">
                <DialogHeader>
                        <DialogTitle className="capitalize">Tạo nhóm mới</DialogTitle>
                </DialogHeader>
                <form className="min-w-0 space-y-4"
                    onSubmit={(e) => void handleSubmit(e)}
                >
                    {/* tên nhóm */}
                    <div className="space-y-2">
                        <Label htmlFor="group-name" className="text-sm font-semibold">
                            Tên nhóm
                        </Label>
                        <Input
                            id="group-name"
                            placeholder="Nhập tên nhóm..."
                            className="glass border-border/50 focus:border-primary/50 transition-smooth"
                            value={groupName}
                            onChange={(e) => setGroupName(e.target.value)}
                            required
                        />
                    </div>

                    {/* mời thành viên */}
                    <div className="space-y-2">
                        <Label htmlFor="invite" className="text-sm font-semibold">
                            Mời thành viên
                        </Label>
                        <Input
                            ref={inviteRef}
                            id="invite"
                            placeholder="Tìm theo tên hoặc tên đăng nhập"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        {/* danh sách bạn bè gợi ý */}
                        {filteredFriends.length > 0 && (
                            <InviteSuggestionList
                                filteredFriends={filteredFriends}
                                onSelect={handleSelectFriend}
                            />
                        )}
                        
                        {/* danh sách người dùng đã chọn */}
                        <p role="status" className="text-xs text-muted-foreground">Đã chọn {invitedUsers.length} thành viên</p>
                        <SelectedUsersList
                            invitedUsers={invitedUsers}
                            onRemove={handleRemoveFriend}
                        />
                    </div>

                    <DialogFooter className="border-none">
                        <Button type="submit" disabled={loading} className="flex-1">
                            {loading ? <span>"Đang tạo..."</span> : (
                                <>
                                    <UserPlus className="size-4 mr-2"/>Tạo nhóm
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};