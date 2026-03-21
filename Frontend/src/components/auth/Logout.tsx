import { useAuthStore } from "@/stores/useAuthStore";
import { Button } from "../ui/button";
import React from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import api from "@/lib/axios";

const Logout = () => {
    const { signOut } = useAuthStore();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await signOut(); 
            navigate("/signin");
        } catch (error) {
            console.error("Đăng xuất thất bại", error);
            toast.error("Đăng xuất thất bại. Vui lòng thử lại.");
        }
    }

    const handleTest = async () => {
        try {
            await api.get("/users/test", {withCredentials: true});
            toast.success("Test request successful!");
        } catch (error) {
            console.error("Test request failed", error);
            toast.error("Test request failed.");
        }
    }

    return(
        <>
        <Button onClick={handleLogout}>Đăng xuất</Button>
        <Button onClick={handleTest}>Test</Button>
        </>
    )
};

export default Logout;
