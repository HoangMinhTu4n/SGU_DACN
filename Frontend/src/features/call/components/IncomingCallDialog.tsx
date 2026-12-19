import { logger } from "@/shared/lib/logger";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { PhoneCall, PhoneIncoming } from "lucide-react";
import { useCallStore } from "@/features/call/store/useCallStore";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { callService } from "@/features/call/services/callService";
import { openCallWindow } from "@/shared/lib/callWindow";
import type { Call } from "@/shared/types/call";

type CallAction = "accept" | "reject";

const IncomingCallPrompt = ({ incomingCall, titleRef }: { incomingCall: Call; titleRef: RefObject<HTMLHeadingElement | null> }) => {
    const requestInFlight = useRef(false);
    const [pendingAction, setPendingAction] = useState<CallAction | null>(null);
    const [error, setError] = useState("");
    const caller = incomingCall?.participants?.find(
        (participant) => participant.userId?._id === incomingCall.callBy,
    )?.userId;
    const callerName = caller?.displayName ?? "Người dùng";
    const callType = incomingCall?.type === "video" ? "Cuộc gọi video" : "Cuộc gọi thoại";
    const loading = pendingAction !== null;

    const handleAction = async (action: CallAction) => {
        if (!incomingCall?._id || requestInFlight.current) return;
        const call = incomingCall;
        requestInFlight.current = true;
        setPendingAction(action);
        setError("");
        titleRef.current?.focus();

        try {
            if (action === "accept") await callService.joinCall(call._id);
            else await callService.rejectCall(call._id);

            // Phản hồi của phiên cũ không được đóng hoặc mở cửa sổ cho phiên mới.
            if (useCallStore.getState().incomingCall?._id !== call._id) return;
            if (action === "accept") {
                const params = new URLSearchParams({ callId: call._id, type: call.type, direction: "incoming" });
                openCallWindow(`call?${params.toString()}`);
            }
            useCallStore.getState().clearIncomingCall();
        } catch (err) {
            logger.error(action === "accept" ? "Không thể tham gia cuộc gọi" : "Không thể từ chối cuộc gọi", err);
            if (useCallStore.getState().incomingCall?._id === call._id) {
                setError(action === "accept"
                    ? "Chưa thể nhận cuộc gọi. Vui lòng thử lại."
                    : "Chưa thể từ chối cuộc gọi. Vui lòng thử lại.");
            }
        } finally {
            requestInFlight.current = false;
            setPendingAction(null);
        }
    };

    return (
        <>
            <DialogHeader>
                <DialogTitle ref={titleRef} tabIndex={-1} className="focus-visible:outline-none">Cuộc gọi đến</DialogTitle>
                <DialogDescription className="sr-only">{callType} từ {callerName}.</DialogDescription>
            </DialogHeader>
            <div className="flex min-w-0 items-center gap-3">
                <UserAvatar type="sidebar" name={callerName} avatarUrl={caller?.avatarUrl ?? undefined} className="shrink-0" />
                <div className="min-w-0">
                    <p className="wrap-anywhere text-sm font-medium">{callerName}</p>
                    <p className="text-xs text-muted-foreground">{callType}</p>
                </div>
            </div>
            {loading && <p role="status" className="text-sm text-muted-foreground">
                {pendingAction === "accept" ? "Đang chấp nhận cuộc gọi..." : "Đang từ chối cuộc gọi..."}
            </p>}
            {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            <DialogFooter className="border-0">
                <Button variant="outline" onClick={() => void handleAction("reject")} disabled={loading}>
                    <PhoneIncoming className="size-4" />Từ chối
                </Button>
                <Button onClick={() => void handleAction("accept")} disabled={loading}>
                    <PhoneCall className="size-4" />Chấp nhận
                </Button>
            </DialogFooter>
        </>
    );
};

export const IncomingCallDialog = () => {
    const titleRef = useRef<HTMLHeadingElement>(null);
    const incomingCall = useCallStore((state) => state.incomingCall);
    const callId = incomingCall?._id ?? null;
    const previousCallId = useRef<string | null>(null);
    useLayoutEffect(() => {
        if (callId && previousCallId.current) titleRef.current?.focus();
        previousCallId.current = callId;
    }, [callId]);
    return (
        <Dialog open={Boolean(incomingCall)}>
            <DialogContent showCloseButton={false} initialFocus={titleRef}
                className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto">
                {incomingCall && <IncomingCallPrompt key={incomingCall._id} incomingCall={incomingCall} titleRef={titleRef} />}
            </DialogContent>
        </Dialog>
    );
};
