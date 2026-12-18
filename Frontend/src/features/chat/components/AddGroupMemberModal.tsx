import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import type { Friend } from "@/shared/types/user";
import type { Conversation } from "@/shared/types/chat";
import { InviteSuggestionList } from "@/features/chat/components/InviteSuggestionList";
import { SelectedUsersList } from "@/features/chat/components/SelectedUsersList";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

interface AddGroupMemberModalProps {
    chat: Conversation;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export const AddGroupMemberModal = ({ chat, open, onOpenChange }: AddGroupMemberModalProps) => {
    const { friends, getFriendList } = useFriendStore();
    const { addGroupMembers, loading } = useChatStore();
    const [search, setSearch] = useState("");
    const [invitedUsers, setInvitedUsers] = useState<Friend[]>([]);

    useEffect(() => {
        if (open) {
            void getFriendList();
        }
    }, [open, getFriendList]);

    const existingMemberIds = useMemo(
        () => new Set(chat.participants.map((participant) => participant.user._id)),
        [chat.participants]
    );

    const availableFriends = useMemo(
        () => friends.filter((friend) => !existingMemberIds.has(friend._id)),
        [friends, existingMemberIds]
    );

    const filteredFriends = useMemo(() => {
        const normalized = search.trim().toLowerCase().replace(/^@/, "");
        if (!normalized) {
            return availableFriends;
        }

        return availableFriends.filter((friend) => {
            const displayName = friend.displayName?.toLowerCase() ?? "";
            const username = friend.username?.toLowerCase() ?? "";
            return displayName.includes(normalized) || username.includes(normalized);
        });
    }, [availableFriends, search]);

    const handleSelectFriend = (friend: Friend) => {
        if (invitedUsers.some((user) => user._id === friend._id)) {
            return;
        }
        setInvitedUsers([...invitedUsers, friend]);
        setSearch("");
    };

    const handleRemoveFriend = (user: Friend) => {
        setInvitedUsers(invitedUsers.filter((member) => member._id !== user._id));
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (invitedUsers.length === 0) {
            toast.warning("Vui lòng chọn ít nhất 1 thành viên để thêm vào nhóm");
            return;
        }

        const conversation = await addGroupMembers(
            chat._id,
            invitedUsers.map((user) => user._id)
        );

        if (conversation) {
            toast.success("Đã thêm thành viên vào nhóm");
        }

        setInvitedUsers([]);
        setSearch("");
        onOpenChange(false);
    };

    const handleClose = (nextOpen: boolean) => {
        onOpenChange(nextOpen);
        if (!nextOpen) {
            setInvitedUsers([]);
            setSearch("");
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-106.25 border-none">
                <DialogHeader>
                    <DialogTitle className="capitalize">Thêm thành viên vào nhóm</DialogTitle>
                </DialogHeader>
                <form className="space-y-4" onSubmit={(e) => void handleSubmit(e)}>
                    <div className="space-y-2">
                        <Label htmlFor="invite" className="text-sm font-semibold">
                            Mời thành viên
                        </Label>
                        <Input
                            id="invite"
                            placeholder="Tìm theo tên hoặc tên đăng nhập"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                        {search && filteredFriends.length > 0 && (
                            <InviteSuggestionList
                                filteredFriends={filteredFriends}
                                onSelect={handleSelectFriend}
                            />
                        )}
                        <SelectedUsersList
                            invitedUsers={invitedUsers}
                            onRemove={handleRemoveFriend}
                        />
                        {availableFriends.length === 0 && (
                            <div className="text-sm text-muted-foreground flex items-center gap-2">
                                <Users className="size-4" />
                                Tất cả bạn bè đã ở trong nhóm.
                            </div>
                        )}
                    </div>

                    <DialogFooter className="border-none">
                        <Button
                            type="submit"
                            disabled={loading}
                            className="flex-1 bg-gradient-chat text-white hover:opacity-90 transition-smooth"
                        >
                            {loading ? (
                                <span>"Đang thêm..."</span>
                            ) : (
                                <>
                                    <UserPlus className="size-4 mr-2" />
                                    Thêm thành viên
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};
