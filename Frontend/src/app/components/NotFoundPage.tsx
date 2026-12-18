import { MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { Button } from "@/shared/ui/button";

export const NotFoundPage = () => {
    const isSignedIn = useAuthStore((state) => Boolean(state.accessToken || state.user));
    return (
        <main className="grid min-h-svh place-items-center bg-muted/40 p-5">
            <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-6 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-xl bg-secondary text-primary">
                    <MessageCircle aria-hidden="true" className="size-5" />
                </span>
                <h1 className="mt-4 text-xl font-semibold">Không tìm thấy trang</h1>
                <p className="mt-2 text-sm text-muted-foreground">Kiểm tra lại đường dẫn hoặc quay về JoyChat.</p>
                <Button asChild className="mt-5">
                    <Link to={isSignedIn ? "/" : "/signin"}>{isSignedIn ? "Về hội thoại" : "Về trang đăng nhập"}</Link>
                </Button>
            </div>
        </main>
    );
};
