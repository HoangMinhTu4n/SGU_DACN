import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { User } from "@/shared/types/user";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { ProfileHeader } from "@/features/profile/components/ProfileHeader";
import { useSocketStore } from "@/app/store/useSocketStore";
import { useFriendStore } from "@/features/friends/store/useFriendStore";

interface OtherUserProfileDialogProps {
    open: boolean;
    setOpen: Dispatch<SetStateAction<boolean>>;
    user: User | null;
}

export const OtherUserProfile = ({ open, setOpen, user }: OtherUserProfileDialogProps) => {
    const titleRef = useRef<HTMLHeadingElement>(null);
    const actionTriggerRef = useRef<HTMLButtonElement | null>(null);
    const onlineUsers = useSocketStore((state) => state.onlineUsers);
    const [confirm, setConfirm] = useState<"remove" | "block" | null>(null);
    const {
        friends, sentList, blockedUsers, blockedByUsers, loading, addFriend,
        removeFriend, blockUser, unblockUser, cancelSentRequest,
        getFriendList, getAllFriendRequest, getBlockedList,
    } = useFriendStore();

    useEffect(() => {
        if (!open) return;
        void Promise.all([getFriendList(), getAllFriendRequest(), getBlockedList()]);
    }, [open, getFriendList, getAllFriendRequest, getBlockedList]);

    if (!user) return null;

    const isFriend = friends.some((friend) => friend._id === user._id);
    const sentRequest = sentList.find((request) => request.to?._id === user._id);
    const isBlocked = blockedUsers.includes(user._id);
    const blockedByOther = blockedByUsers.includes(user._id);
    const fields = [
        { label: "Email", value: user.email },
        { label: "Số điện thoại", value: user.phone },
    ].filter(({ value }) => Boolean(value));
    const isBlocking = confirm === "block";

    const confirmAction = async () => {
        if (isBlocking) await blockUser(user._id);
        else await removeFriend(user._id);
    };

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => {
            if (!nextOpen) setConfirm(null);
            setOpen(nextOpen);
        }}>
            <DialogContent initialFocus={titleRef} className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle ref={titleRef} tabIndex={-1} className="pr-8 text-lg font-semibold leading-6">Hồ sơ người dùng</DialogTitle>
                </DialogHeader>
                <ProfileHeader user={user} isOnline={onlineUsers.includes(user._id)} bio={user.bio ?? ""} />
                {fields.length > 0 && (
                    <dl className="divide-y divide-border rounded-xl border border-border px-3">
                        {fields.map(({ label, value }) => (
                            <div key={label} className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
                                <dt className="text-muted-foreground">{label}</dt>
                                <dd className="wrap-anywhere font-medium">{value}</dd>
                            </div>
                        ))}
                    </dl>
                )}
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
                    {!isFriend && !isBlocked && !blockedByOther && (
                        <Button type="button" variant={sentRequest ? "outline" : "default"} disabled={loading}
                            onClick={() => {
                                if (sentRequest) void cancelSentRequest(sentRequest._id);
                                else void addFriend(user._id);
                            }}>
                            {sentRequest ? "Hủy lời mời" : "Kết bạn"}
                        </Button>
                    )}
                    {isFriend && (
                        <Button type="button" variant="outline" disabled={loading} onClick={(event) => { actionTriggerRef.current = event.currentTarget; setConfirm("remove"); }}>
                            Hủy kết bạn
                        </Button>
                    )}
                    {(isFriend || isBlocked) && (
                        <Button type="button" variant="outline" disabled={loading || blockedByOther}
                            onClick={(event) => {
                                actionTriggerRef.current = event.currentTarget;
                                if (isBlocked) void unblockUser(user._id);
                                else setConfirm("block");
                            }}>
                            {blockedByOther ? "Đã bị chặn" : isBlocked ? "Bỏ chặn" : "Chặn"}
                        </Button>
                    )}
                </div>
                <ConfirmDialog returnFocus={() => actionTriggerRef.current?.isConnected ? actionTriggerRef.current : titleRef.current} open={confirm !== null} onOpenChange={(nextOpen) => { if (!nextOpen) setConfirm(null); }}
                    title={isBlocking ? "Chặn người dùng" : "Hủy kết bạn"}
                    description={isBlocking ? "Người này sẽ không thể nhắn tin hoặc gọi cho bạn." : "Người này sẽ bị xóa khỏi danh sách bạn bè của bạn."}
                    confirmLabel={isBlocking ? "Chặn" : "Hủy kết bạn"} destructive onConfirm={confirmAction} />
            </DialogContent>
        </Dialog>
    );
};
