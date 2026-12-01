import type { User } from "@/types/user";
import { useSocketStore } from "@/stores/useSocketStore";
import { AvatarUploader } from "./AvatarUploader";
import { ProfileHeader } from "./ProfileHeader";

interface ProfileCardProps {
    user: User | null;
}

export const ProfileCard = ({ user }: ProfileCardProps) => {
    const { onlineUsers } = useSocketStore();
    if (!user) return null;

    const isOnline = onlineUsers.includes(user._id);
    const bio = user.bio || "Chưa có thông tin cá nhân nào được cập nhật.";

    return (
        <ProfileHeader
            user={user}
            isOnline={isOnline}
            bio={bio}
            avatarActions={<AvatarUploader />}
        />
    );
};
