import { useEffect, useRef, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/useAuthStore";

const ProtectedRoute = () => {
    const { accessToken, loading, refresh, fetchMe } = useAuthStore();
    const [starting, setStarting] = useState(true);
    const initStartedRef = useRef(false);
    const location = useLocation();

    useEffect(() => {
        // StrictMode chạy effect 2 lần trong dev: chỉ init một lần.
        if (initStartedRef.current) return;
        initStartedRef.current = true;

        const init = async () => {
            // Refresh trang: accessToken chỉ nằm trong memory, cần lấy lại từ refresh token.
            let token = useAuthStore.getState().accessToken;
            if (!token) {
                await refresh();
                token = useAuthStore.getState().accessToken;
            }

            // Đọc state mới sau await thay vì dùng closure cũ.
            if (token && !useAuthStore.getState().user) {
                await fetchMe();
            }

            setStarting(false);
        };

        void init();
    }, [refresh, fetchMe]);

    if (starting || loading) {
        return (
            <div className="flex items-center justify-center h-screen text-muted-foreground">
                Đang tải trang...
            </div>
        );
    }

    if (!accessToken) {
        return (
            <Navigate
                to="/signin"
                replace
                state={{ from: location.pathname + location.search }}
            />
        );
    }

    return <Outlet />;
};

export { ProtectedRoute };
