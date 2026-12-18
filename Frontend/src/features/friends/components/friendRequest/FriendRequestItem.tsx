import type { ReactNode } from "react";
import { FriendPerson } from "@/features/friends/components/FriendPerson";
import type { FriendRequest } from "@/shared/types/user";

interface RequestItemProps {
    requestInfo: FriendRequest;
    actions: ReactNode;
    type: "sent" | "received";
}

export const FriendRequestItem = ({ requestInfo, actions, type }: RequestItemProps) => {
    const person = type === "sent" ? requestInfo.to : requestInfo.from;
    if (!person) return null;

    return (
        <div className="space-y-3 rounded-xl border border-border bg-background p-3">
            <FriendPerson person={person} />
            {requestInfo.message?.trim() && (
                <p className="whitespace-pre-wrap wrap-anywhere rounded-lg bg-muted/55 px-3 py-2.5 text-sm leading-relaxed">
                    {requestInfo.message}
                </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">{actions}</div>
        </div>
    );
};
