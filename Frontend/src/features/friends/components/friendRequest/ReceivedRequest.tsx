import { logger } from "@/shared/lib/logger";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { FriendRequestItem } from "@/features/friends/components/friendRequest/FriendRequestItem";
import { Button } from "@/shared/ui/button";
import { toast } from "sonner";

export const ReceivedRequest = () => {
    const {acceptRequest, rejectRequest, receivedList, loading} = useFriendStore();

    if(!receivedList || receivedList.length === 0) {
        return (
            <p className="text-sm text-muted-foreground">
                Không có yêu cầu kết bạn nào.
            </p>
        )
    }

    const handleAccept = async (requestId: string) => {
        try {
            const result = await acceptRequest(requestId);
            if(result){
                toast.success("Đã chấp nhận yêu cầu kết bạn!");
            } else {
                toast.warning("Yêu cầu kết bạn không tồn tại hoặc đã được xử lý.");
                void useFriendStore.getState().getAllFriendRequest(); // làm mới lại danh sách yêu cầu kết bạn
            }
        } catch (error) {
            logger.error("Lỗi khi chấp nhận yêu cầu kết bạn:", error);
            toast.error("Không thể chấp nhận yêu cầu kết bạn. Vui lòng thử lại.");
        }
    }

    const handleReject = async (requestId: string) => {
        try {
            await rejectRequest(requestId);
            toast.info("Đã từ chối yêu cầu kết bạn.");
        } catch (error) {
            logger.error("Lỗi khi từ chối yêu cầu kết bạn:", error);
            toast.error("Không thể từ chối yêu cầu kết bạn. Vui lòng thử lại.");
        }
    }

    return (
        <div className="space-y-3 mt-4">
            {
                receivedList.map((req) => (
                    <FriendRequestItem 
                        key={req._id} 
                        requestInfo={req}   
                        actions={
                            <div className="flex gap-2">
                                <Button size="sm" variant="primary" onClick={() => void handleAccept(req._id)} disabled={loading}>Chấp nhận</Button>
                                <Button size="sm" variant="destructiveOutline" onClick={() => void handleReject(req._id)} disabled={loading}>Từ chối</Button>
                            </div>
                        }
                        type="received"
                    />
                ))
            }
        </div>
    )
}