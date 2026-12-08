import type { Participant } from "@/shared/types/chat";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { Ellipsis } from "lucide-react";

interface GroupChatAvatarProps {
    participants: Participant[];
    type: "chat" | "sidebar";
}

export const GroupChatAvatar = ({ participants, type }: GroupChatAvatarProps) => {
    const avatars = [];
    const limit = Math.min(participants.length, 4); // giới hạn số lượng avatar hiển thị
    for (let i = 0; i < limit; i++) {
        const member = participants[i];
        avatars.push(
            <UserAvatar key={i} type={type} name={member.user.displayName} avatarUrl={member.user.avatarUrl ?? undefined}/>
        );
    }
    return (
        <div className="relative flex -space-x-2 *:data-[slot=avatar]:ring-background *:data-[slot=avatar]:ring-2">
            {avatars}
            {/* Nếu có nhiều hơn 4 thành viên, hiển thị dấu ... */}
            {participants.length > 4 &&(
                <div className="flex items-center z-10 justify-center size-8 rounded-full bg-muted ring-2 ring-background text-muted-foreground">
                    <Ellipsis className="size-4"/>
                </div>
            )}
        </div>
    )
}