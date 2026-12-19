import { useRef, type Dispatch, type SetStateAction, type RefObject } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { ProfileCard } from "@/features/profile/components/ProfileCard";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { PersonalInfoForm } from "@/features/profile/components/PersonalInfoForm";
import { PreferencesForm } from "@/features/profile/components/PreferencesForm";

interface ProfileDialogProps {
    returnFocus?: RefObject<HTMLElement | null>;
    open: boolean;
    setOpen: Dispatch<SetStateAction<boolean>>;
}

export const ProfileDialog = ({ open, setOpen, returnFocus }: ProfileDialogProps) => {
    const personalTabRef = useRef<HTMLButtonElement>(null);
    const user = useAuthStore((state) => state.user);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent initialFocus={personalTabRef} finalFocus={returnFocus} className="flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
                <DialogHeader className="shrink-0 border-b border-border px-4 py-4 pr-12 sm:px-6">
                    <DialogTitle className="text-lg font-semibold leading-6">Tài khoản</DialogTitle>
                </DialogHeader>
                <div tabIndex={0} role="region" aria-label="Nội dung tài khoản" className="beautiful-scrollbar min-h-0 overflow-y-auto focus-visible:-outline-offset-2 px-4 pt-4 sm:px-6">
                    <ProfileCard user={user} />
                    <Tabs defaultValue="personal" className="mt-4 flex-col gap-4">
                        <TabsList aria-label="Thông tin tài khoản" className="grid w-full grid-cols-2">
                            <TabsTrigger ref={personalTabRef} value="personal">Hồ sơ</TabsTrigger>
                            <TabsTrigger value="preferences">Giao diện</TabsTrigger>
                        </TabsList>
                        <TabsContent value="personal">
                            <PersonalInfoForm key={user?._id ?? "profile"} userInfo={user} />
                        </TabsContent>
                        <TabsContent value="preferences" className="pb-4">
                            <PreferencesForm />
                        </TabsContent>
                    </Tabs>
                </div>
            </DialogContent>
        </Dialog>
    );
};
