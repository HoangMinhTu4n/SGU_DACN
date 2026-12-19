import { useAuthStore } from "@/features/auth/store/useAuthStore";
import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

const baseURL = import.meta.env.VITE_API_URL as string | undefined;

export const api = axios.create({
    ...(baseURL ? { baseURL } : {}),
    withCredentials: true,
});

type RetriableRequest = InternalAxiosRequestConfig & { _retried?: boolean };

const AUTH_ENDPOINTS = ["/auth/sign-in", "/auth/sign-up", "/auth/refresh"];

// Nhiều request hết hạn cùng lúc chỉ được gọi /auth/refresh một lần.
let refreshPromise: Promise<string> | null = null;

const refreshAccessToken = (): Promise<string> => {
    if (!refreshPromise) {
        refreshPromise = api
            .post<{ accessToken: string }>("/auth/refresh")
            .then((res) => {
                const accessToken = res.data.accessToken;
                useAuthStore.getState().setAccessToken(accessToken);
                return accessToken;
            })
            .finally(() => {
                refreshPromise = null;
            });
    }

    return refreshPromise;
};

api.interceptors.request.use((config) => {
    const { accessToken } = useAuthStore.getState();
    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
        const originalRequest = error.config as RetriableRequest | undefined;

        if (!originalRequest || !error.response || originalRequest._retried) {
            return Promise.reject(error);
        }

        const url = originalRequest.url ?? "";
        if (AUTH_ENDPOINTS.some((endpoint) => url.includes(endpoint))) {
            return Promise.reject(error);
        }

        // 403 ở đây là access token hết hạn. Chỉ thử lại đúng 1 lần nên
        // lỗi phân quyền thật cũng không tạo vòng lặp hay bắn hàng loạt refresh.
        if (error.response.status !== 403) {
            return Promise.reject(error);
        }

        originalRequest._retried = true;

        try {
            const accessToken = await refreshAccessToken();
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            return api(originalRequest);
        } catch (refreshError) {
            useAuthStore.getState().clearState();
            return Promise.reject(
                refreshError instanceof Error ? refreshError : new Error("Refresh token thất bại"),
            );
        }
    },
);


