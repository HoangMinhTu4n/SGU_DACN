import api from "@/lib/axios";

export const authService = {
    signUp: async (username: string, password: string, email: string, firstName: string, lastName: string) => {
        const response = await api.post("/auth/sign-up", {
            username,
            password,
            email,
            firstName,
            lastName
        });
        return response.data;
    },

    signIn: async (username: string, password: string) => {
        const response = await api.post("/auth/sign-in", {
            username,
            password
        });
        return response.data; // accessToken sẽ được trả về ở đây
    },

    signOut: async () => {
        return api.post("/auth/sign-out", {});
    },

    fetchMe: async () => {
        const response = await api.get("/users/me");
        return response.data; // user sẽ được trả về ở đây
    },

    refresh: async () => {
        const res = await api.post("/auth/refresh");
        return res.data.accessToken; // accessToken mới sẽ được trả về đây
    },
};
