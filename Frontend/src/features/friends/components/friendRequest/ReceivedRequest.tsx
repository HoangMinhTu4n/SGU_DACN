import { useState } from "react";
import { toast } from "sonner";
import { FriendRequestItem } from "@/features/friends/components/friendRequest/FriendRequestItem";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import type { FriendRequest } from "@/shared/types/user";
import { Button } from "@/shared/ui/button";

export const ReceivedRequest = ({ onMessage }: { onMessage: (userId: string) => void }) => {
    const { acceptRequest, rejectRequest, receivedList, loading } = useFriendStore();
    const [accepted, setAccepted] = useState<FriendRequest["from"]>();
    const [error, setError] = useState("");

    const handleAccept = async (request: FriendRequest) => {
        setError("");
        try {
            const result = await acceptRequest(request._id);
            if (result) {
                setAccepted(request.from);
                return;
            }
            setError(result === false
                ? "Lời mời không còn trong danh sách hoặc đã được xử lý."
                : "Chưa thể chấp nhận lời mời. Vui lòng thử lại.");
            if (result === false) void useFriendStore.getState().getAllFriendRequest();
        } catch {
            setError("Chưa thể chấp nhận lời mời. Vui lòng thử lại.");
        }
    };

    const handleReject = async (requestId: string) => {
        setError("");
        try {
            await rejectRequest(requestId);
            toast.info("Đã từ chối lời mời kết bạn.");
        } catch {
            setError("Chưa thể từ chối lời mời. Vui lòng thử lại.");
        }
    };

    return (
        <div className="mt-3 space-y-3">
            {error && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
            {accepted && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary p-3">
                    <p role="status" className="text-sm text-secondary-foreground">Bạn và {accepted.displayName} đã kết bạn.</p>
                    <Button type="button" size="sm" onClick={() => onMessage(accepted._id)}>Nhắn tin</Button>
                </div>
            )}
            {!accepted && receivedList.length === 0 && (
                <p className="text-sm text-muted-foreground">Bạn chưa có lời mời kết bạn.</p>
            )}
            {receivedList.map((request) => (
                <FriendRequestItem key={request._id} requestInfo={request} type="received"
                    actions={(
                        <>
                            <Button type="button" size="sm" variant="outline" disabled={loading}
                                onClick={() => void handleReject(request._id)}>Từ chối</Button>
                            <Button type="button" size="sm" disabled={loading}
                                onClick={() => void handleAccept(request)}>Chấp nhận</Button>
                        </>
                    )} />
            ))}
        </div>
    );
};
