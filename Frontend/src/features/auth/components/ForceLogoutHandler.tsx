import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/useAuthStore";

/** Redirect một lần khi socket báo force-logout; store đã clear state trước đó. */
export const ForceLogoutHandler = () => {
    const forceLoggedOut = useAuthStore((state) => state.forceLoggedOut);
    const navigate = useNavigate();

    useEffect(() => {
        if (!forceLoggedOut) return;
        void navigate("/signin", { replace: true });
    }, [forceLoggedOut, navigate]);

    return null;
};
