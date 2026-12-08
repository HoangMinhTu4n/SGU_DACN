import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { Card } from "@/shared/ui/card";
import { MessageCircle } from "lucide-react";
import { Dialog, DialogTrigger } from "@/shared/ui/dialog";
import { FriendListModal } from "@/features/chat/components/createNewChat/FriendListModal";
import { useState } from "react";

export const CreateNewChat = () => {
    const {getFriendList} = useFriendStore();
    const [open, setOpen] = useState(false);

    const handleGetFriends = async () => {
        await getFriendList();
    };

    return (
        <div className="flex gap-2">
            <Card className="flex-1 p-3 glass hover:shadow-soft transition-smooth cursor-pointer group/card"
                onClick={() => void handleGetFriends()}
            >
                <Dialog open={open} onOpenChange={setOpen}>
                    <DialogTrigger className="focus:outline-none cursor-pointer">
                        <div className="flex items-center gap-4 ">
                            <div className="size-8 bg-gradient-chat rounded-full flex items-center justify-center group-hover/card:scale-110 transition-bounce">
                                <MessageCircle className="size-4 text-white"/>
                            </div>
                            <span className="text-sm font-medium capitalize">Gửi tin nhắn mới</span>
                        </div>
                    </DialogTrigger>
                    <FriendListModal onClose={() => setOpen(false)} />
                </Dialog>
            </Card>
        </div>
    );
};