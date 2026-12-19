import { useRef, useState, type ComponentProps } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";

interface ConfirmDialogProps {
    returnFocus?: ComponentProps<typeof DialogContent>["finalFocus"];
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    loading?: boolean;
    onConfirm: () => void | Promise<void>;
}

export const ConfirmDialog = ({
    open,
    onOpenChange,
    returnFocus,
    title,
    description,
    confirmLabel = "Xác nhận",
    cancelLabel = "Hủy",
    destructive = false,
    loading = false,
    onConfirm,
}: ConfirmDialogProps) => {
    const cancelRef = useRef<HTMLButtonElement>(null);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const requestInFlight = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const busy = loading || pending;

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen && (requestInFlight.current || busy)) return;
        if (!nextOpen) setError("");
        onOpenChange(nextOpen);
    };

    const handleConfirm = async () => {
        if (requestInFlight.current || busy) return;
        requestInFlight.current = true;
        setPending(true);
        setError("");
        titleRef.current?.focus();
        try {
            await onConfirm();
            onOpenChange(false);
        } catch {
            setError("Chưa thể hoàn tất thao tác. Vui lòng thử lại.");
        } finally {
            requestInFlight.current = false;
            setPending(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}
            onOpenChangeComplete={(isOpen) => { if (!isOpen) setError(""); }}>
            <DialogContent showCloseButton={!busy} initialFocus={cancelRef} finalFocus={returnFocus} className="max-h-[calc(100dvh-1.5rem)] max-w-[calc(100%-4rem)] overflow-y-auto shadow-xl sm:max-w-[22rem]">
                <DialogHeader>
                    <DialogTitle ref={titleRef} tabIndex={-1} className="pr-8 focus-visible:outline-none">{title}</DialogTitle>
                    {description && <DialogDescription>{description}</DialogDescription>}
                </DialogHeader>
                {busy && <p role="status" className="text-sm text-muted-foreground">Đang xử lý...</p>}
                {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
                <DialogFooter className="border-0" aria-busy={busy}>
                    <Button ref={cancelRef} type="button" variant="outline" disabled={busy} onClick={() => handleOpenChange(false)}>
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant={destructive ? "destructive" : "default"}
                        disabled={busy}
                        onClick={() => void handleConfirm()}
                    >
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
