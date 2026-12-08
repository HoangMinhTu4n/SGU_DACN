import type { UseFormRegister } from "react-hook-form";
import type { IFormValues } from "@/features/friends/components/addFriend/AddFriendModal";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { DialogFooter } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { UserPlus } from "lucide-react";

interface SendRequestProps{
    register: UseFormRegister<IFormValues>;
    loading: boolean;
    searchedUsername: string;
    onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
    onBack: () => void;
}

export const SendFriendRequestForm = ({ register, loading, searchedUsername, onSubmit, onBack }: SendRequestProps) => {
    return (
        <form onSubmit={onSubmit} className="space-y-4">
            <div>
                <span className="text-sm text-emerald-500">
                    Đã tìm thấy <span className="font-semibold">@{searchedUsername}</span>
                </span>
            </div>

            <div className="space-y-2">
                <Label htmlFor="message" className="text-sm font-semibold">Giới thiệu</Label>
                <Textarea id="message" rows={3}
                    placeholder="Chào bạn, mình muốn kết bạn với bạn!"
                    className="glass border-border/50 focus:border-primary/50 transition-smooth resize-none"
                    {...register("message")}
                ></Textarea>
            </div>

            <DialogFooter className="border-none">
                <Button type="button" variant="outline" className="flex-1 glass hover:text-destructive" onClick={onBack}>Quay lại</Button>
                <Button type="submit" disabled={loading} className="flex-1 bg-gradient-chat text-white hover:opacity-90 transition-smooth">
                    {loading ? (<span>Đang gửi...</span>) :(
                        <>
                            <UserPlus className="size-4 mr-2"/>Kết bạn
                        </>
                    )}
                </Button>
            </DialogFooter>

        </form>
    )
}