import { useUserStore } from "@/features/profile/store/useUserStore";
import { useRef } from "react";
import { Button } from "@/shared/ui/button";
import { Camera } from "lucide-react";
import { IMAGE_ACCEPT } from "@/shared/lib/constants";

export const AvatarUploader = () => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const {updateAvatarUrl} = useUserStore();

    const handleClick = () => {
        fileInputRef.current?.click();
    }

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if(!file) return;

        const formData = new FormData();
        formData.append("file", file);
        await updateAvatarUrl(formData);

    }

    return (
        <>
            <Button
                type="button"
                size="icon-sm"
                variant="secondary"
                aria-label="Thay đổi ảnh đại diện"
                onClick={handleClick}
                className="absolute -bottom-1 -right-1 rounded-full border border-border bg-background shadow-sm"
            >
                <Camera className="size-4"/>
            </Button>
            <input type="file" accept={IMAGE_ACCEPT} hidden ref={fileInputRef} onChange={(e) => void handleUpload(e)} />
        </>
    );
}