import { logger } from "@/lib/logger";
import { create } from "zustand";
import { toast } from "sonner";
import { authService } from "@/services/authService";
import type { AuthState } from "@/types/store";
import {persist} from "zustand/middleware";
import { useChatStore } from "./useChatStore";
import { useFriendStore } from "./useFriendStore";

export const useAuthStore = create<AuthState>()(
    persist((set, get) => ({
    accessToken: null,
    user: null,
    loading: false,

    setAccessToken: (accessToken) => set({ accessToken }),

    setUser: (user) => {
        set({ user });
    },

    clearState: () => {
        set({ accessToken: null, user: null, loading: false });
        useChatStore.getState().reset();

        // Chỉ xóa storage của app này, không xóa sạch storage của cả origin
        // (theme, dữ liệu app khác và scroll position không bị ảnh hưởng).
        useAuthStore.persist.clearStorage();
        useChatStore.persist.clearStorage();
        Object.keys(sessionStorage)
            .filter((key) => key.startsWith("chat-scroll-"))
            .forEach((key) => sessionStorage.removeItem(key));
    },

    signUp: async (username, password, email, firstName, lastName) => {
        try {
            set({ loading: true });
            // gọi api để đăng ký
            await authService.signUp(username, password, email, firstName, lastName);
            toast.success("Đăng ký thành công! Bạn sẽ được chuyển sang trang đăng nhập.");
        } catch (error) {
            logger.error("Đăng ký thất bại", error);
            toast.error("Đăng ký thất bại. Vui lòng thử lại.");
            
        } finally {
            set({ loading: false });
        }
    },

    signIn: async (username, password) => {
        try {
            get().clearState(); // xóa state cũ trước khi đăng nhập để đảm bảo không còn dữ liệu nào liên quan đến phiên đăng nhập cũ
            set({ loading: true });

            
            // gọi api để đăng nhập
            const { accessToken } = await authService.signIn(username, password);
            get().setAccessToken(accessToken);

            await get().fetchMe(); // lấy thông tin người dùng sau khi đăng nhập thành công
            useChatStore.getState().fetchConversations(); // lấy danh sách cuộc trò chuyện sau khi đăng nhập thành công
            useFriendStore.getState().getAllFriendRequest(); // lấy danh sách yêu cầu kết bạn sau khi đăng nhập thành công

            toast.success("Chào mừng bạn quay lại với JoyChat!");
        } catch (error) {
            logger.error("Đăng nhập thất bại", error);
            toast.error("Đăng nhập thất bại. Vui lòng kiểm tra tên đăng nhập và mật khẩu.");
        } finally {
            set({ loading: false });
        }
    },

    signOut: async () => {
        try {
            get().clearState();
            await authService.signOut();
            toast.success("Đăng xuất thành công!");
        } catch (error) {
            logger.error("Đăng xuất thất bại", error);
            toast.error("Đăng xuất thất bại. Vui lòng thử lại.");
        }
    },

    fetchMe: async () => {
        try {
            set({ loading: true });
            const { user } = await authService.fetchMe();
            set({ user });
        } catch (error) {
            logger.error("Lấy thông tin người dùng thất bại", error);
            set({ user: null, accessToken: null });
            toast.error("Lấy thông tin người dùng thất bại. Vui lòng thử lại.");
        } finally {
            set({ loading: false });
        }
    },
    
    refresh: async () => {
        try {
            set({ loading: true });
            const {user, fetchMe, setAccessToken} = get();
            const accessToken = await authService.refresh();

            setAccessToken(accessToken);

            if(!user) {
                await fetchMe();
            }
        } catch (error) {
            logger.error("Làm mới token thất bại", error);
            toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
            get().clearState();
        } finally {
            set({ loading: false });
        }
    },


}),{
    name: "auth-storage", // tên key trong localStorage
    partialize: (state) => ({ user: state.user }), // chỉ lưu thông tin user vào localStorage, không lưu accessToken
})
);