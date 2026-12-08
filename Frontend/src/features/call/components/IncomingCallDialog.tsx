import { logger } from "@/shared/lib/logger";
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { PhoneCall, PhoneIncoming } from "lucide-react";
import { useCallStore } from "@/features/call/store/useCallStore";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { callService } from "@/features/call/services/callService";
import { openCallWindow } from "@/shared/lib/callWindow";

export const IncomingCallDialog = () => {
    const { incomingCall, clearIncomingCall } = useCallStore();
    const [loading, setLoading] = useState(false);

    const caller = useMemo(() => {
        if (!incomingCall) {
            return null;
        }
        const match = incomingCall.participants?.find(
            (participant) => participant.userId?._id === incomingCall.callBy
        );
        return match?.userId ?? null;
    }, [incomingCall]);

    const handleAccept = async () => {
        if (!incomingCall?._id) {
            return;
        }

        try {
            setLoading(true);

            // Join ngay ở cửa sổ hiện tại để đảm bảo sender nhận được "call:joined"
            // trước khi popup call khởi tạo media/signaling.
            await callService.joinCall(incomingCall._id);

            const params = new URLSearchParams({
                callId: incomingCall._id,
                type: incomingCall.type,
                direction: "incoming",
            });

            openCallWindow(`call?${params.toString()}`);
            clearIncomingCall();
        } catch (err) {
            logger.error("Không thể tham gia cuộc gọi", err);
        } finally {
            setLoading(false);
        }
    };

    const handleReject = async () => {
        if (!incomingCall?._id) {
            clearIncomingCall();
            return;
        }
        try {
            setLoading(true);
            await callService.rejectCall(incomingCall._id);
        } catch (err) {
            logger.error("Không thể từ chối cuộc gọi", err);
        } finally {
            setLoading(false);
            clearIncomingCall();
        }
    };

    return (
    <Dialog open={Boolean(incomingCall)}>
            <DialogContent showCloseButton={false}>
                <DialogHeader>
                    <DialogTitle>Cuộc gọi đến</DialogTitle>
                </DialogHeader>
                <div className="flex items-center gap-3">
                    <UserAvatar
                        type="sidebar"
                        name={caller?.displayName ?? "JoyChat"}
                        avatarUrl={caller?.avatarUrl ?? undefined}
                    />
                    <div>
                        <p className="text-sm font-medium">
                            {caller?.displayName ?? "Người dùng"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {incomingCall?.type === "video" ? "Cuộc gọi video" : "Cuộc gọi audio"}
                        </p>
                    </div>
                </div>
                <DialogFooter className="border border-none">
                    <Button variant="outline" onClick={() => void handleReject()} disabled={loading}>
                        <PhoneIncoming className="size-4" />
                        Từ chối
                    </Button>
                    <Button onClick={() => void handleAccept()} disabled={loading}>
                        <PhoneCall className="size-4" />
                        Chấp nhận
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
