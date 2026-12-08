import { useEffect, type Dispatch, type SetStateAction } from "react";
import type { User } from "@/shared/types/user";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { ProfileHeader } from "@/features/profile/components/ProfileHeader";
import { useSocketStore } from "@/app/store/useSocketStore";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { Heart } from "lucide-react";


interface OtherUserProfileDialogProps {
    open: boolean;
    setOpen: Dispatch<SetStateAction<boolean>>;
    user: User | null;
}

export const OtherUserProfile = ({ open, setOpen, user }: OtherUserProfileDialogProps) => {
    const { onlineUsers } = useSocketStore();
    const {
        friends,
        sentList,
        blockedUsers,
        blockedByUsers,
        loading,
        addFriend,
        removeFriend,
        blockUser,
        unblockUser,
        cancelSentRequest,
        getFriendList,
        getAllFriendRequest,
        getBlockedList,
    } = useFriendStore();

    useEffect(() => {
        if (!open) return;

        const loadFriendData = async () => {
            await Promise.all([getFriendList(), getAllFriendRequest(), getBlockedList()]);
        };

        void loadFriendData();
    }, [open, getFriendList, getAllFriendRequest, getBlockedList]);

    if (!user) return null;

    const isOnline = onlineUsers.includes(user._id);
    const isFriend = friends.some((friend) => friend._id === user._id);
    const sentRequest = sentList.find((request) => request.to?._id === user._id);
    const isBlocked = blockedUsers.includes(user._id);
    const blockedByOther = blockedByUsers.includes(user._id);


    const handleFriendAction = async () => {
        if (sentRequest) {
            await cancelSentRequest(sentRequest._id);
            return;
        }

        await addFriend(user._id);
    };

    const handleRemoveFriend = async () => {
        await removeFriend(user._id);
    };

    const handleBlockAction = async () => {
        if (isBlocked) {
            await unblockUser(user._id);
            return;
        }

        await blockUser(user._id);
    };
    
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="overflow-y-auto max-h-[95vh] w-162.5 max-w-162.5 sm:max-w-162.5 p-0 bg-transparent border-0 shadow-2xl">
                <div className="bg-gradient-glass">
                    <div className="max-w-4xl mx-auto p-4">
                        {/* heading */}
                        <DialogHeader className="mb-6">
                            <DialogTitle className="text-2xl font-bold text-foreground">
                                Hồ sơ người dùng
                            </DialogTitle>
                        </DialogHeader>
                        <ProfileHeader
                            user={user}
                            isOnline={isOnline}
                            actions={
                                isFriend ? (
                                    <div className="flex items-center gap-2">
                                        <Badge
                                            className={cn("flex items-center gap-1 capitalize", isOnline ? "text-green-700 bg-green-100" : "bg-slate-100 text-slate-700")}
                                        >
                                            <div className={cn("size-2 rounded-full mt-0.5", isOnline ? "bg-green-500 animate-pulse" : "bg-slate-500")} />
                                            {isOnline ? "Online" : "Offline"}
                                        </Badge>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="destructiveOutline"
                                            disabled={loading}
                                            onClick={() => void handleRemoveFriend()}
                                            className="no-underline"
                                        >
                                            Hủy bạn bè
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={isBlocked ? "secondary" : "outline"}
                                            disabled={loading || blockedByOther}
                                            onClick={() => void handleBlockAction()}
                                            className="no-underline"
                                        >
                                            {blockedByOther ? "Đã bị chặn" : isBlocked ? "Bỏ chặn" : "Chặn"}
                                        </Button>
                                    </div>
                                ) : (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={sentRequest ? "outline" : "secondary"}
                                        disabled={loading}
                                        onClick={() => void handleFriendAction()}
                                        className="font-semibold"
                                    >
                                        {sentRequest ? "Hủy lời mời" : "Kết bạn"}
                                    </Button>
                                )
                            }
                        />
                        {/* tabs */}
                        <Tabs
                        defaultValue="personal"
                        className="my-4 flex flex-col overflow-hidden"
                        >
                        <TabsList className="grid w-full grid-cols-3 glass-light">
                            <TabsTrigger
                            value="personal"
                            className="data-[state=active]:glass-strong"
                            >
                            Tài Khoản
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="personal">
                            <Card className="glass-strong border-border/30">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Heart className="size-5 text-primary" />
                                        Thông tin cá nhân
                                    </CardTitle>
                                    <CardDescription>
                                        Thông tin tài khoản của người dùng này
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="displayName">Tên hiển thị</Label>
                                                <Input
                                                    id="displayName"
                                                    value={user.displayName ?? ""}
                                                    readOnly
                                                    className="glass-light border-border/30"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="username">Tên người dùng</Label>
                                                <Input
                                                    id="username"
                                                    value={user.username ?? ""}
                                                    readOnly
                                                    className="glass-light border-border/30"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="email">Email</Label>
                                                <Input
                                                    id="email"
                                                    type="email"
                                                    value={user.email ?? ""}
                                                    readOnly
                                                    className="glass-light border-border/30"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="phone">Số điện thoại</Label>
                                                <Input
                                                    id="phone"
                                                    value={user.phone ?? "Chưa cập nhật"}
                                                    readOnly
                                                    className="glass-light border-border/30"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="bio">Giới thiệu</Label>
                                            <Textarea
                                                id="bio"
                                                rows={3}
                                                value={user.bio ?? "Chưa có thông tin cá nhân nào được cập nhật."}
                                                readOnly
                                                className="glass-light border-border/30 resize-none"
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>
                        </Tabs>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}