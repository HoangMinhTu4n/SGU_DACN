import type { Friend } from "@/shared/types/user";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { X } from "lucide-react";

interface SelectedUsersListProps {
    invitedUsers: Friend[];
    onRemove: (user: Friend) => void;
}

export const SelectedUsersList = ({ invitedUsers, onRemove }: SelectedUsersListProps) => {
    if(invitedUsers.length === 0){
        return;
    }
    
    return (
        <div className="flex flex-wrap gap-2 pt-2">
           {
                invitedUsers.map((user) => (
                    <div key={user._id} className="flex items-center gap-1 bg-muted text-sm rounded-full px-2 py-1">
                        <UserAvatar type="chat" name={user.displayName} avatarUrl={user.avatarUrl} />
                        <span>{user.displayName}</span>

                        <button
                            type="button"
                            aria-label={`Bỏ chọn ${user.displayName}`}
                            className="inline-flex size-6 items-center justify-center rounded-full cursor-pointer hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            onClick={() => onRemove(user)}
                        >
                            <X className="size-3" />
                        </button>
                    </div>
                ))
           }
        </div>
    );
}