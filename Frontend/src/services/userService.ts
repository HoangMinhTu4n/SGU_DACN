import api from "@/lib/axios";
import type { UpdateUserProfilePayload } from "@/types/user";

export const userService = {
    uploadAvatar: async (formData: FormData) => {
        const res = await api.post("/users/upload-avatar", formData, {
            headers: {"Content-Type": "multipart/form-data"},
        });

        if(res.status === 400){
            throw new Error(res.data.message);
        }

        return res.data;
    },

    updateProfile: async (payload: UpdateUserProfilePayload) => {
        const res = await api.patch("/users/profile", payload);
        return res.data;
    },
};