import { useRef, type ComponentProps } from "react";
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

    const handleConfirm = async () => {
        try {
            await onConfirm();
        } finally {
            onOpenChange(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent initialFocus={cancelRef} finalFocus={returnFocus} className="max-h-[calc(100dvh-1.5rem)] max-w-[calc(100%-4rem)] overflow-y-auto shadow-xl sm:max-w-[22rem]">
                <DialogHeader>
                    <DialogTitle className="pr-8">{title}</DialogTitle>
                    {description && <DialogDescription>{description}</DialogDescription>}
                </DialogHeader>
                <DialogFooter className="border-0">
                    <Button ref={cancelRef} type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant={destructive ? "destructive" : "default"}
                        disabled={loading}
                        onClick={() => void handleConfirm()}
                    >
                        {confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
