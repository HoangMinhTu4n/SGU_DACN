import { useRef, useState } from "react";
import { ChevronsUpDown, UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { ProfileDialog } from "@/features/profile/components/ProfileDialog";
import { Logout } from "@/features/auth/components/Logout";
import type { User } from "@/shared/types/user";

export function NavUser({ user }: { user: User }) {
    const accountMenuRef = useRef<HTMLButtonElement>(null);
    const [profileOpen, setProfileOpen] = useState(false);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger ref={accountMenuRef} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                    <Avatar className="size-9">
                        <AvatarImage src={user.avatarUrl} alt="" />
                        <AvatarFallback>{user.displayName.charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{user.displayName}</span>
                        <span className="block truncate text-xs text-muted-foreground">@{user.username}</span>
                    </span>
                    <ChevronsUpDown aria-hidden="true" className="size-4 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="min-w-48" side="top" align="start">
                    <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                        <UserIcon />
                        Tài khoản
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <Logout />
                </DropdownMenuContent>
            </DropdownMenu>
            <ProfileDialog returnFocus={accountMenuRef} open={profileOpen} setOpen={setProfileOpen} />
        </>
    );
}
