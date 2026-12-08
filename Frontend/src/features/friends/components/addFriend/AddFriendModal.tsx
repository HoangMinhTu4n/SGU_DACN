import { logger } from "@/shared/lib/logger";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { UserPlus } from "lucide-react";
import type { User } from "@/shared/types/user";
import { useFriendStore } from "@/features/friends/store/useFriendStore";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { SendFriendRequestForm } from "@/features/friends/components/addFriend/SendFriendRequestForm";
import { SearchForm } from "@/features/friends/components/addFriend/SearchForm";

export interface IFormValues{
    username: string;
    message: string;
}

export const AddFriendModal = () => {
    const [isFound, setIsFound] = useState<boolean | null>(null);
    const [searchUser, setSearchUser] = useState<User>();
    const [searchedUsername, setSearchedUsername] = useState("");
    const {loading, searchByUsername, addFriend} = useFriendStore();

    const {
        register,
        handleSubmit,
        control,
        reset, formState: { errors }
    } = useForm<IFormValues>({
        defaultValues: {
            username: "",
            message: "",
        }
    }); 

    // useWatch thay cho watch(): watch() không memoizable theo React Compiler.
    const usernameValue = useWatch({ control, name: "username" });

    const handleSearch = handleSubmit(async (data) => {
        const username = data.username.trim();
        if(!username) return;

        setIsFound(null);
        setSearchedUsername(username);

        try {
            const foundUser = await searchByUsername(username);
            if(foundUser) {
                setIsFound(true);
                setSearchUser(foundUser);
            } else {
                setIsFound(false);
            }
        } catch (error) {
            logger.error("Lỗi khi tìm kiếm user:", error);
            setIsFound(false);
        }
    });

    const handleSend = handleSubmit(async (data) => {
        if(!searchUser) return;
        try {
            const message = await addFriend(searchUser._id, data.message.trim());
            toast.success(message);

            handleCancel();
        } catch (error) {
            logger.error("Lỗi khi thêm bạn:", error);
            toast.error("Gửi lời mời kết bạn thất bại. Vui lòng thử lại.");
        }
    });

    const handleCancel = () => {
        reset();
        setSearchedUsername("");
        setIsFound(null);
    };
    

    return (
        <Dialog>
            <DialogTrigger nativeButton={false} render={
                <div className="flex justify-center items-center size-5 rounded-full hover:bg-siderbar-accent cursor-pointer z-10">
                    <UserPlus className="size-4"/>
                    <span className="sr-only">Thêm bạn bè</span>
                </div>
            } >
            </DialogTrigger>
            <DialogContent className="sm:max-w-106.5 border-none">
                <DialogHeader>
                    <DialogTitle>Kết bạn</DialogTitle>
                </DialogHeader>
                {!isFound && <>
                        <SearchForm 
                            register={register}
                            errors={errors}
                            usernameValue={usernameValue}
                            loading={loading}
                            isFound={isFound}
                            searchedUsername={searchedUsername}
                            onSubmit={(e) => void handleSearch(e)}
                            onCancel={handleCancel}
                        />
                    </> 
                }

                {isFound && <>
                        <SendFriendRequestForm 
                            register={register}
                            loading={loading}
                            searchedUsername={searchedUsername}
                            onSubmit={(e) => void handleSend(e)}
                            onBack={() => setIsFound(null)}
                        />
                    </>
                }

            </DialogContent>
        </Dialog>
    );
};
