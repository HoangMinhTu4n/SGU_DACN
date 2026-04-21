import { useFriendStore } from "@/stores/useFriendStore";
import { FriendRequestItem } from "./FriendRequestItem";
import { Button } from "../ui/button";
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
        await cancelSentRequest(sentRequestId);
        toast.success("Đã hủy lời mời kết bạn");
        return;
    };
    return (
        <div className="space-y-3 mt-4">
            {sentList.map((req) => (
                <FriendRequestItem key={req._id} requestInfo={req} actions={<Button className="no-underline" size="sm" variant="destructiveOutline" onClick={() => handleFriendAction(req._id)}>Hủy lời mời</Button>} type="sent" />
            ))}
        </div>
    );
}