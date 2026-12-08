import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { IFormValues } from "@/features/friends/components/addFriend/AddFriendModal";
import { Label } from "@/shared/ui/label";
import { Input } from "@/shared/ui/input";
import { DialogClose, DialogFooter } from "@/shared/ui/dialog";
import { Button } from "@/shared/ui/button";
import { Search } from "lucide-react";

interface SearchFromProps {
    register: UseFormRegister<IFormValues>;
    errors: FieldErrors<IFormValues>;
    loading: boolean;
    usernameValue: string;
    isFound: boolean | null;
    searchedUsername: string;
    onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
    onCancel: () => void;
}

const SearchForm = ({ register, errors, loading, usernameValue, isFound, searchedUsername, onSubmit, onCancel }: SearchFromProps) => {
    return (
        <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
                <Label htmlFor="username" className="text-sm font-semibold">Tìm kiếm bạn bè bằng username</Label>
                <Input id="username"
                 placeholder="Nhập username"
                 className="glass border-border/50 focus:border-primary/50 transition-smooth"
                 {...register("username", { required: "Username không được để trống" })}
                />
                {errors.username && <p className="text-destructive text-sm mt-1">{errors.username.message}</p>}

                {isFound === false && (
                    <span className="text-destructive text-sm mt-1">
                        Không tìm thấy người dùng
                        <span className="font-semibold">@{searchedUsername}</span>
                    </span>
                )}
            </div>
            <DialogFooter className="border-none">
                <DialogClose render={() => <Button type="button" variant="outline" className="flex-1 glass hover:text-destructive" onClick={onCancel}>Hủy</Button>}>
                </DialogClose>
                <Button type="submit" disabled={loading || !usernameValue?.trim()} className="flex-1 bg-gradient-chat text-white hover:opacity-90 transition-smooth">
                    {loading ? (<span>Đang tìm...</span>) : (
                        <><Search className="size-4 mr-2"/>Tìm người dùng</>
                    )}
                </Button>
            </DialogFooter>
        </form>
    )
}

export { SearchForm };