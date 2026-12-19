import type { ReactNode } from "react";
import type { User } from "@/shared/types/user";
import { cn } from "@/shared/lib/utils";
import { UserAvatar } from "@/features/chat/components/UserAvatar";

interface ProfileHeaderProps {
    user: User;
    isOnline: boolean;
    bio?: string;
    actions?: ReactNode;
    avatarActions?: ReactNode;
}

export const ProfileHeader = ({ user, isOnline, bio, actions, avatarActions }: ProfileHeaderProps) => (
    <div className="space-y-4 rounded-xl border border-border bg-muted/45 p-3 sm:p-4">
        <div className="flex items-start gap-3.5">
            <div className="relative shrink-0">
                <UserAvatar type="profile" name={user.displayName} avatarUrl={user.avatarUrl}
                    className="size-14 text-xl sm:size-16 sm:text-2xl" />
                {avatarActions}
            </div>
            <div className="min-w-0 space-y-1">
                <h3 className="break-words text-base font-semibold leading-6">{user.displayName}</h3>
                <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span aria-hidden="true" className={cn("size-2 rounded-full", isOnline ? "bg-status-online" : "bg-status-offline")} />
                    {isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
                </span>
            </div>
        </div>
        {bio && <p className="wrap-anywhere text-sm leading-relaxed text-muted-foreground">{bio}</p>}
        {actions}
    </div>
);
