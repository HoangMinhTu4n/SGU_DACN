import { api } from "@/shared/lib/axios";
import type { UpdateUserProfilePayload, User } from "@/shared/types/user";

interface UploadAvatarResponse {
    avatarUrl: string;
}

interface UpdateProfileResponse {
    user?: User;
    message?: string;
}

export const userService = {
    async uploadAvatar(formData: FormData): Promise<UploadAvatarResponse> {
        const res = await api.post<UploadAvatarResponse>("/users/upload-avatar", formData, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return res.data;
    },

    async updateProfile(payload: UpdateUserProfilePayload): Promise<UpdateProfileResponse> {
        const res = await api.patch<UpdateProfileResponse>("/users/profile", payload);
        return res.data;
    },
};
