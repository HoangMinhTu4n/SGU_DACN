import { logger } from "@/lib/logger";
import { useAuthStore } from "@/stores/useAuthStore";
import { Button } from "../ui/button";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { LogOutIcon } from "lucide-react";

const Logout = () => {
    const { signOut } = useAuthStore();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await signOut(); 
            navigate("/signin");
        } catch (error) {
            logger.error("Đăng xuất thất bại", error);
            toast.error("Đăng xuất thất bại. Vui lòng thử lại.");
        }
    }

    return(
        <Button variant="completeGhost" onClick={handleLogout} className="cursor-pointer">
            <LogOutIcon className="text-destructive"/>Đăng xuất
        </Button>
    )
};

export default Logout;
