import { useAuthStore } from "@/stores/useAuthStore";
import React, { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router";
import { set } from "zod";

const ProtectedRoute = () => {
    const { accessToken, user, loading, refresh, fetchMe } = useAuthStore();
    const [starting, setStarting] = useState(true);

    const init = async () => {
        //Có thể xảy ra khi refresh trang
        if(!accessToken){
            await refresh();
        }

        if(accessToken && !user){
            await fetchMe();
        }

        setStarting(false);
    }

    useEffect(() => {
        init();
    }, [])

    if(starting || loading) {
        return (
            <div className="flex items-center justify-center h-screen">
                Đang tải trang...
            </div>
        )
    }

    if(!accessToken){
        return (
            <Navigate to="/signin" replace />
        )
    }

    return (
        <Outlet/>
    )
}

export default ProtectedRoute;