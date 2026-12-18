import { UserAvatar } from "@/features/chat/components/UserAvatar";
import type { Friend } from "@/shared/types/user";

export const FriendPerson = ({ person }: { person: Friend }) => (
    <div className="flex min-w-0 items-center gap-3">
        <UserAvatar type="chat" name={person.displayName} avatarUrl={person.avatarUrl} className="size-10 shrink-0" />
        <div className="min-w-0">
            <p className="truncate font-medium" title={person.displayName}>{person.displayName}</p>
            <p className="truncate text-xs text-muted-foreground">@{person.username}</p>
        </div>
    </div>
);
