import { logger } from "@/shared/lib/logger";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { FriendRequestItem } from "@/features/friends/components/friendRequest/FriendRequestItem";
import { Button } from "@/shared/ui/button";
import { toast } from "sonner";

export const SentRequest = () => {
    const { sentList, cancelSentRequest } = useFriendStore();
    if(!sentList || sentList.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">Không có yêu cầu kết bạn nào đã gửi.
                Bạn chưa gửi lời mời kết bạn nào.
            </p>
        );
    }

    const handleFriendAction = async (sentRequestId: string) => {
        try {
            await cancelSentRequest(sentRequestId);
            toast.success("Đã hủy lời mời kết bạn");
        } catch (error) {
            logger.error("Lỗi khi hủy lời mời kết bạn:", error);
            toast.error("Không thể hủy lời mời kết bạn. Vui lòng thử lại.");
        }
    };
    return (
        <div className="space-y-3 mt-4">
            {sentList.map((req) => (
                <FriendRequestItem key={req._id} requestInfo={req} actions={<Button className="no-underline" size="sm" variant="destructiveOutline" onClick={() => void handleFriendAction(req._id)}>Hủy lời mời</Button>} type="sent" />
            ))}
        </div>
    );
}