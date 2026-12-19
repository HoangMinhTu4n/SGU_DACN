import type { Friend } from "@/shared/types/user";
import { UserAvatar } from "@/features/chat/components/UserAvatar";

interface InviteSuggestionListProps {
    filteredFriends: Friend[];
    onSelect: (friend: Friend) => void;
}

export const InviteSuggestionList = ({ filteredFriends, onSelect }: InviteSuggestionListProps) => {
    if(filteredFriends.length === 0){
        return;
    }

    return (
        <div className="border rounded-lg mt-2 max-h-45 overflow-y-auto divide-y">
             {filteredFriends.map((friend) => (
                <button
                    type="button"
                    key={friend._id}
                    className="flex w-full items-center gap-3 p-2 text-left cursor-pointer hover:bg-muted transition"
                    onClick={() => onSelect(friend)}
                >
                    <UserAvatar type="chat" name={friend.displayName} avatarUrl={friend.avatarUrl} />
                    <span className="min-w-0">
                        <span className="block truncate font-medium">{friend.displayName}</span>
                        <span className="block truncate text-xs text-muted-foreground">@{friend.username}</span>
                    </span>
                </button>
            ))}
        </div>
    );
};