import type { FriendRequest } from "@/shared/types/user";
import type { ReactNode } from "react";
import { UserAvatar } from "@/features/chat/components/UserAvatar";

interface RequestItemProps{
    requestInfo: FriendRequest;
    actions: ReactNode;
    type: "sent" | "received";
}


export const FriendRequestItem = ({ requestInfo, actions, type }: RequestItemProps) => {
    if(!requestInfo) return;
    const info = type === "sent" ? requestInfo.to : requestInfo.from;

    // logger.log(info);

    if(!info) return;

    return <div className="flex items-center justify-between rounded-lg shadow-md border border-primary-foreground p-3">
        <div className="flex items-center gap-3">
            <UserAvatar type="sidebar" name={info.displayName} avatarUrl={info.avatarUrl} />
            <div>
                <p className="font-medium">{info.displayName}</p>
                <p className="text-sm text-muted-foreground">@{info.username}</p>
            </div>
        </div>
        {actions}
    </div>
}