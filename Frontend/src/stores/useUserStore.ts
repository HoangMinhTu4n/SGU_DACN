import { logger } from "@/lib/logger";
import { create } from 'zustand';
import type { UserState } from '../types/store';
import { userService } from '@/services/userService';
import { useAuthStore } from './useAuthStore';
import { toast } from 'sonner';
import { useChatStore } from './useChatStore';

export const useUserStore = create<UserState>(() => ({
    updateAvatarUrl: async (formData) => {
        try {
            const {user, setUser} = useAuthStore.getState();
            const data = await userService.uploadAvatar(formData);

            if(user){
                setUser({
                    ...user,
                    avatarUrl: data.avatarUrl,
                });

                useChatStore.getState().fetchConversations(); // đồng bộ nhanh cho local, realtime cho user khác xử lý ở backend socket emit
            }
        } catch (error) {
            logger.error("Lỗi khi updateAvatarUrl:", error);
            toast.error("Cập nhật avatar thất bại. Vui lòng thử lại.");
        }
    },

    updateUserProfile: async (payload) => {
        try {
            const { user, setUser } = useAuthStore.getState();
            const data = await userService.updateProfile(payload);

            if (user && data?.user) {
                setUser(data.user);
                useChatStore.getState().fetchConversations();
            }

            toast.success(data?.message || "Cập nhật thông tin thành công");
        } catch (error) {
            logger.error("Lỗi khi updateUserProfile:", error);
            const errorMessage =
                (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                "Cập nhật thông tin thất bại. Vui lòng thử lại.";
            toast.error(errorMessage);
        }
    },

}))