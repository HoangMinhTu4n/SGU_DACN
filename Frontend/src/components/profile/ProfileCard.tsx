import type { User } from "@/types/user";
import { Card, CardContent } from "../ui/card";
import { UserAvatar } from "../chat/UserAvatar";
import { cn } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { useSocketStore } from "@/stores/useSocketStore";
import { AvatarUploader } from "./AvatarUploader";

interface ProfileCardProps {
    user: User | null;
}

export const ProfileCard = ({ user }: ProfileCardProps) => {
    const {onlineUsers} = useSocketStore();
    const isOnline = onlineUsers.includes(user?._id || "") ? true : false;
    if(!user) return;

    // Không mutate props/store: dùng biến local để hiển thị placeholder.
    const bio = user.bio || "Chưa có thông tin cá nhân nào được cập nhật.";
    return (
        <Card className="overflow-hidden p-0 h-40 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500">
            <CardContent className="mt-10 pb-8 flex flex-col sm:flex-row items-center sm:items-end gap-6">
                <div className="relative">
                    <UserAvatar 
                        type="profile"
                        name={user.displayName}
                        avatarUrl={user.avatarUrl}
                        className="ring-4 ring-white shadow-lg"
                    />
                    {/* todo: upload avatar */}
                    <AvatarUploader />
                </div>
                {/* user info */}
                <div className="text-center sm:text-left flex-1">
                    <h1 className="text-2xl font-semibold tracking-tight text-white">
                        {user.displayName}
                    </h1>
                    {bio && (
                        <p className="text-white/70 text-sm mt-2 max-w-lg line-clamp-2">
                            {bio}
                        </p>
                    )}
                    
                </div>
                {/* status */}
                <Badge
                    className={cn("flex items-center gap-1 capitalize", isOnline ? "text-green-700 bg-green-100" : "bg-slate-100 text-slate-700")}
                >
                    <div className={cn("size-2 rounded-full mt-0.5", isOnline ? "bg-green-500 animate-pulse" : "bg-slate-500")}>
                        {/* {isOnline ? "Online" : "Offline"} */}
                    </div>
                        {isOnline ? "Online" : "Offline"}
                </Badge>
                
            </CardContent>
        </Card>
    );
};