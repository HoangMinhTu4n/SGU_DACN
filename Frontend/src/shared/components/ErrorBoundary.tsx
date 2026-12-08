import { logger } from "@/shared/lib/logger";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
    children: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false };

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { hasError: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        logger.error("Lỗi UI không được xử lý:", error, info.componentStack);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background text-foreground">
                    <h1 className="text-xl font-semibold">Đã xảy ra lỗi</h1>
                    <p className="text-sm text-muted-foreground">
                        Vui lòng tải lại trang để tiếp tục.
                    </p>
                    <button
                        type="button"
                        className="rounded-md bg-primary px-4 py-2 text-primary-foreground"
                        onClick={() => window.location.reload()}
                    >
                        Tải lại trang
                    </button>
                </div>
            );
        }

        return this.props.children;
    }
}
