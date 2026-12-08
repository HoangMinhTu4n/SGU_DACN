import { logger } from "@/shared/lib/logger";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { Button } from "@/shared/ui/button";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { LogOutIcon } from "lucide-react";

const Logout = () => {
    const { signOut } = useAuthStore();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await signOut(); 
            void navigate("/signin");
        } catch (error) {
            logger.error("Đăng xuất thất bại", error);
            toast.error("Đăng xuất thất bại. Vui lòng thử lại.");
        }
    }

    return(
        <Button variant="completeGhost" onClick={() => void handleLogout()} className="cursor-pointer">
            <LogOutIcon className="text-destructive"/>Đăng xuất
        </Button>
    )
};

export { Logout };
