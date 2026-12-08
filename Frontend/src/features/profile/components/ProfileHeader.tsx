import type { ReactNode } from "react";
import type { User } from "@/shared/types/user";
import { Card, CardContent } from "@/shared/ui/card";
import { Badge } from "@/shared/ui/badge";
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
    <Card className="overflow-hidden p-0 h-40 bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500">
        <CardContent className="mt-10 pb-8 flex flex-col sm:flex-row items-center sm:items-end gap-6">
            <div className="relative">
                <UserAvatar
                    type="profile"
                    name={user.displayName}
                    avatarUrl={user.avatarUrl}
                    className="ring-4 ring-white shadow-lg"
                />
                {avatarActions}
            </div>
            <div className="text-center sm:text-left flex-1">
                <h1 className="text-2xl font-semibold tracking-tight text-white">
                    {user.displayName}
                </h1>
                {bio && (
                    <p className="text-white/70 text-sm mt-2 max-w-lg line-clamp-2">{bio}</p>
                )}
            </div>
            {actions ?? (
                <Badge className={cn("flex items-center gap-1 capitalize", isOnline ? "text-green-700 bg-green-100" : "bg-slate-100 text-slate-700")}>
                    <div className={cn("size-2 rounded-full mt-0.5", isOnline ? "bg-green-500 animate-pulse" : "bg-slate-500")} />
                    {isOnline ? "Online" : "Offline"}
                </Badge>
            )}
        </CardContent>
    </Card>
);
