import { useFriendStore } from "@/stores/useFriendStore";
import { FriendRequestItem } from "./FriendRequestItem";

export const SentRequest = () => {
    const { sentList } = useFriendStore();
    if(!sentList || sentList.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">Không có yêu cầu kết bạn nào đã gửi.
                Bạn chưa gửi lời mời kết bạn nào.
            </p>
        );
    }
    return (
        <div className="space-y-3 mt-4">
            {sentList.map((req) => (
                <FriendRequestItem key={req._id} requestInfo={req} actions={<p className="text-muted-foreground text-sm">Đang chờ trả lời...</p>} type="sent" />
            ))}
        </div>
    );
}