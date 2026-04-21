import { useEffect, type Dispatch, type SetStateAction } from "react";
import type { User } from "@/types/user";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { cn } from "@/lib/utils";
import { UserAvatar } from "../chat/UserAvatar";
import { useSocketStore } from "@/stores/useSocketStore";
import { useFriendStore } from "@/stores/useFriendStore";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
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

        loadFriendData();
    }, [open, getFriendList, getAllFriendRequest, getBlockedList]);

    if (!user) return null;

    const isOnline = onlineUsers.includes(user._id);
    const isFriend = friends.some((friend) => friend._id === user._id);
    const sentRequest = sentList.find((request) => request.to?._id === user._id);
    const isBlocked = blockedUsers.includes(user._id);
    const blockedByOther = blockedByUsers.includes(user._id);


    console.log(user);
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
                        <Card className="overflow-hidden p-0 h-40 bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500">
                            <CardContent className="mt-10 pb-8 flex flex-col sm:flex-row items-center sm:items-end gap-6">
                                <div className="relative">
                                    <UserAvatar 
                                        type="profile"
                                        name={user.displayName}
                                        avatarUrl={user.avatarUrl}
                                        className="ring-4 ring-white shadow-lg"
                                    />
                                </div>
                                {/* user info */}
                                <div className="text-center sm:text-left flex-1">
                                    <h1 className="text-2xl font-semibold tracking-tight text-white">
                                        {user.displayName}
                                    </h1>
                                    {user.bio && (
                                        <p className="text-white/70 text-sm mt-2 max-w-lg line-clamp-2">
                                            {user.bio}
                                        </p>
                                    )}
                                    
                                </div>
                                {/* status */}
                                {isFriend ? (
                                    <div className="flex items-center gap-2">
                                        <Badge
                                            className={cn("flex items-center gap-1 capitalize", isOnline ? "text-green-700 bg-green-100" : "bg-slate-100 text-slate-700")}
                                        >
                                            <div className={cn("size-2 rounded-full mt-0.5", isOnline ? "bg-green-500 animate-pulse" : "bg-slate-500")}>
                                            </div>
                                                {isOnline ? "Online" : "Offline"}
                                        </Badge>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="destructiveOutline"
                                            disabled={loading}
                                            onClick={handleRemoveFriend}
                                            className="no-underline"
                                        >
                                            Hủy bạn bè
                                        </Button>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant={isBlocked ? "secondary" : "outline"}
                                            disabled={loading || blockedByOther}
                                            onClick={handleBlockAction}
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
                                        onClick={handleFriendAction}
                                        className="font-semibold"
                                    >
                                        {sentRequest ? "Hủy lời mời" : "Kết bạn"}
                                    </Button>
                                )}
                                
                            </CardContent>
                        </Card>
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