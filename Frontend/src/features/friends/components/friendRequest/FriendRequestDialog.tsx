import { useChatStore } from "@/features/chat/store/useChatStore";
import { logger } from "@/shared/lib/logger";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/shared/ui/dialog";
import { 
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/shared/ui/tabs";
import {useFriendStore} from "@/features/friends/store/useFriendStore";
import { SentRequest } from "@/features/friends/components/friendRequest/SentRequest";
import { ReceivedRequest } from "@/features/friends/components/friendRequest/ReceivedRequest";

interface FriendRequestDialogProps {
    open: boolean;
    setOpen: Dispatch<SetStateAction<boolean>>;
}



export const FriendRequestDialog = ({ open, setOpen }: FriendRequestDialogProps) => {
    const [tab, setTab] = useState("received");
    const { getAllFriendRequest } = useFriendStore();
    
    useEffect(() => {
        if (!open) return;

        const loadRequest = async () => {
            try {
                await getAllFriendRequest();
            } catch (error) {
                logger.error("Lỗi khi tải danh sách yêu cầu kết bạn:", error);
            }
        };
        void loadRequest();
    }, [open, getAllFriendRequest]);
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Lời mời kết bạn</DialogTitle>
                </DialogHeader>
                <Tabs value={tab} onValueChange={setTab} className="flex-col">
                    <TabsList className="grid w-full grid-cols-2">
                        <TabsTrigger value="received">Đã nhận</TabsTrigger>
                        <TabsTrigger value="sent">Đã gửi</TabsTrigger>
                    </TabsList>
                    <TabsContent value="received">
                        <div>
                            {/* Hiển thị danh sách yêu cầu kết bạn đã nhận */}
                            <ReceivedRequest onMessage={(userId) => {
                                setOpen(false);
                                void useChatStore.getState().createConversation("private", "", [userId]);
                            }} />
                        </div>
                    </TabsContent>
                    <TabsContent value="sent">
                        <div>
                            {/* Hiển thị danh sách yêu cầu kết bạn đã gửi */}
                            <SentRequest />
                        </div>
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}