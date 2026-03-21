import { useAuthStore } from "@/stores/useAuthStore";
import axios from "axios";
import { use } from "react";

const api = axios.create({
    baseURL: import.meta.env.MODE === "production" ? "/api" : "http://localhost:5001/api",
    withCredentials: true,
});

// Thêm interceptor để tự động thêm accessToken vào header của mỗi request
api.interceptors.request.use((config) => {
    const {accessToken} = useAuthStore.getState(); // lấy accessToken từ Zustand store
    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
});

// Tự động gọi refresh token khi nhận được lỗi access token hết hạn
api.interceptors.response.use(response => response, async error => {
    const originalRequest = error.config;

    //Những api ko cần check
    if(originalRequest.url?.includes("/auth/sign-in") ||
        originalRequest.url?.includes("/auth/sign-up") ||
        originalRequest.url?.includes("/auth/refresh")) {
        return Promise.reject(error);
    }

    originalRequest._retryCount = originalRequest._retryCount || 0;

    // Nếu lỗi là do access token hết hạn
    if(error.response?.status === 403 && originalRequest._retryCount < 4) {
        originalRequest._retryCount += 1; // tăng số lần thử lại
        console.log("refresh", originalRequest._retryCount);
        try {
            const res = await api.post("/auth/refresh", {withCredentials: true});
            const newAccessToken = res.data.accessToken;

            useAuthStore.getState().setAccessToken(newAccessToken); // cập nhật accessToken mới vào Zustand store
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`; // cập nhật header của request gốc với accessToken mới
            return api(originalRequest); // thử gửi lại request gốc

        } catch (error) {
            useAuthStore.getState().clearState(); // nếu refresh token cũng thất bại, xóa toàn bộ state (đăng xuất)
            return Promise.reject(error);
        }
    }

    return Promise.reject(error);
});

export default api;