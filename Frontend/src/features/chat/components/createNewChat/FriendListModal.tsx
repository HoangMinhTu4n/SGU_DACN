import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { MessageCircleMore } from "lucide-react";
import { EmptyState } from "@/shared/components/EmptyState";
import { Card } from "@/shared/ui/card";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { useChatStore } from "@/features/chat/store/useChatStore";
import { Input } from "@/shared/ui/input";
import { useMemo, useState } from "react";


interface FriendListModalProps {
    onClose?: () => void;
}

export const FriendListModal = ({ onClose }: FriendListModalProps) => {
    const {friends} = useFriendStore();
    const {createConversation} = useChatStore();
    const [searchTerm, setSearchTerm] = useState("");


    const handleAddConversation = async (friendId: string) => {
        // logger.log(friendId)
        await createConversation("private", "", [friendId]);
        onClose?.();
    };

    const filteredFriends = useMemo(() => {
        if (!friends) {
            return [];
        }

        const normalizedTerm = searchTerm.trim().toLowerCase().replace(/^@/, "");
        if (!normalizedTerm) {
            return friends;
        }

        return friends.filter((friend) => {
            const displayName = friend.displayName?.toLowerCase() ?? "";
            const username = friend.username?.toLowerCase() ?? "";
            return displayName.includes(normalizedTerm) || username.includes(normalizedTerm);
        });
    }, [friends, searchTerm]);

    return (
        <DialogContent className="glass max-w-md">
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-xl capitalize">
                    <MessageCircleMore className="size-5"/>
                    Bắt đầu hội thoại mới
                </DialogTitle>
            </DialogHeader>

            {/* friends list */}
            <div className="space-y-4">
                <h1 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide">Danh sách bạn bè</h1>
                <Input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Tìm theo tên hoặc tên đăng nhập"
                    className="h-10"
                    aria-label="Tìm bạn theo tên hoặc tên đăng nhập"
                />
                <div className="space-y-2 max-h-60 overflow-y-auto beautiful-scrollbar">
                    {friends.length === 0 ? (
                        <EmptyState title="Chưa có bạn bè nào. Hãy kết bạn để bắt đầu trò chuyện!" />
                    ) : filteredFriends.length === 0 ? (
                        <EmptyState title="Không tìm thấy bạn nào phù hợp." />
                    ) : (
                        filteredFriends.map((friend) => (
                        <Card key={friend._id}
                            onClick={() => void handleAddConversation(friend._id)}
                            className="p-3 cursor-pointer transition-smooth hover:shadow-soft glass hover:bg-muted/30 group/friendCard"
                        >
                            <div className="flex items-center gap-3">
                                {/* avatar */}
                                <div className="relative">
                                    <UserAvatar
                                        type="sidebar"
                                        name={friend.displayName}
                                        avatarUrl={friend.avatarUrl}
                                    />
                                </div>
                                {/* info */}
                                <div className="flex-1 min-w-0 flex flex-col">
                                    <h2 className="font-semibold text-sm truncate">
                                        {friend.displayName}
                                    </h2>
                                    <span className="text-sm text-muted-foreground">@{friend.username}</span>
                                </div>
                            </div>
                        </Card>
                        ))
                    )}
                </div>
            </div>
        </DialogContent>
    );
};