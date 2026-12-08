import { api } from "@/shared/lib/axios";
import type { User } from "@/shared/types/user";

interface SignInResponse {
    accessToken: string;
}

interface FetchMeResponse {
    user: User;
}

interface RefreshResponse {
    accessToken: string;
}

export const authService = {
    async signUp(username: string, password: string, email: string, firstName: string, lastName: string): Promise<void> {
        await api.post("/auth/sign-up", { username, password, email, firstName, lastName });
    },

    async signIn(username: string, password: string): Promise<SignInResponse> {
        const response = await api.post<SignInResponse>("/auth/sign-in", { username, password });
        return response.data;
    },

    async signOut(): Promise<void> {
        await api.post("/auth/sign-out", {});
    },

    async fetchMe(): Promise<FetchMeResponse> {
        const response = await api.get<FetchMeResponse>("/users/me");
        return response.data;
    },

    async refresh(): Promise<string> {
        const res = await api.post<RefreshResponse>("/auth/refresh");
        return res.data.accessToken;
    },
};
