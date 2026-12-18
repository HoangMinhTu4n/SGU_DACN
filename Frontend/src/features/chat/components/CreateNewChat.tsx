import { useState } from "react";
import { SquarePen } from "lucide-react";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { Dialog, DialogTrigger } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { FriendListModal } from "@/features/chat/components/createNewChat/FriendListModal";

export const CreateNewChat = () => {
    const getFriendList = useFriendStore((state) => state.getFriendList);
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (nextOpen) void getFriendList();
        }}>
            <DialogTrigger render={<Button type="button" size="icon-lg" className="rounded-xl" />}
                aria-label="Tin nhắn mới" title="Tin nhắn mới">
                <SquarePen />
            </DialogTrigger>
            <FriendListModal onClose={() => setOpen(false)} />
        </Dialog>
    );
};
