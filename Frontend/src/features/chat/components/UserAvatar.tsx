import {cn} from "@/shared/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";

interface IUserAvatarProps {
    type: "sidebar" | "chat" | "profile";
    name: string;
    avatarUrl?: string | undefined;
    className?: string | undefined;

}

export const UserAvatar = ({ type, name, avatarUrl, className }: IUserAvatarProps) => {
    if(!name){
        name = "JoyChat";
    }
    return (
        <Avatar className={cn(
            type === "sidebar" && "size-12 text-base",
            type === "chat" && "size-8 text-sm",
            type === "profile" && "size-24 text-3xl",
            className,
        )}>
            <AvatarImage src={avatarUrl} alt={name} />
            <AvatarFallback className="bg-secondary font-semibold text-secondary-foreground">
                {name.charAt(0).toUpperCase()}
            </AvatarFallback>
        </Avatar>
    )
};