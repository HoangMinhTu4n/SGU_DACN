import { useAuthStore } from "@/stores/useAuthStore";
import type { Conversation } from "@/types/chat";
import { lazy, Suspense, useRef, useState } from "react";
import { Button } from "../ui/button";
import { Paperclip, Send } from "lucide-react";
import { Input } from "../ui/input";
// emoji-mart khá nặng: chỉ tải khi người dùng mở picker.
const EmojiPicker = lazy(() =>
    import("./EmojiPicker").then((m) => ({ default: m.EmojiPicker })),
);
import { useChatStore } from "@/stores/useChatStore";
import { toast } from "sonner";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "video/mp4",
    "video/webm",
    "video/quicktime",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const MessageInput = ({selectedConvo, canMessage = true}: {selectedConvo: Conversation; canMessage?: boolean}) => {
    const {user} = useAuthStore();
    const {sendPrivateMessage, sendGroupMessage, sendPrivateFile, sendGroupFile} = useChatStore();
    const [value, setValue] = useState("");
    const fileInputRef = useRef<HTMLInputElement>(null);

    if(!user){
        return;
    }

    const sendMessage = async () => {
        if(!value.trim()){
            return;
        }

        const currValue = value;
        setValue("");

        try {
            if(selectedConvo.type === "private"){
                const participants = selectedConvo.participants;
                const otherUser =  participants.filter((p) => p.user._id !== user._id)[0];
                await sendPrivateMessage(otherUser.user._id, currValue);
            } else {
                await sendGroupMessage(selectedConvo._id, currValue);
            }
        } catch (error) {
            console.error("Gửi tin nhắn thất bại", error);
            toast.error("Gửi tin nhắn thất bại. Vui lòng thử lại.");
        }
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if(e.key === "Enter"){
            e.preventDefault();
            sendMessage();
        }
    };

    const handlePickFile = () => {
        fileInputRef.current?.click();
    };

    const handleSendFile = async (file?: File) => {
        if(!file){
            return;
        }

        if(file.size > MAX_FILE_SIZE){
            toast.error("File vượt quá 25MB. Vui lòng chọn file nhỏ hơn.");
            return;
        }

        if(!ALLOWED_FILE_TYPES.has(file.type)){
            toast.error("Chỉ hỗ trợ ảnh, video, PDF, DOC, DOCX.");
            return;
        }

        try {
            if(selectedConvo.type === "private"){
                const participants = selectedConvo.participants;
                const otherUser = participants.find((p) => p.user._id !== user._id);

                if(!otherUser?.user._id){
                    toast.error("Không tìm thấy người nhận.");
                    return;
                }

                await sendPrivateFile(otherUser.user._id, file, selectedConvo._id, value);
            } else {
                await sendGroupFile(selectedConvo._id, file, value);
            }

            setValue("");
            toast.success("Đã gửi file");
        } catch (error) {
            console.error("Gửi file thất bại", error);
            toast.error("Gửi file thất bại. Vui lòng thử lại.");
        } finally {
            if(fileInputRef.current){
                fileInputRef.current.value = "";
            }
        }
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        await handleSendFile(file);
    };



    if (!canMessage) {
        return (
            <div className="flex items-center justify-center p-3 min-h-14 bg-gradient-chat text-white text-sm font-semibold">
                Không thể nhắn tin cho người không phải bạn bè
            </div>
        );
    }

    return (
        <div className="flex items-center gap-2 p-3 min-h-14 bg-background">
            <Button type="button" variant="ghost" size="icon" className="hover:bg-primary/10 transition-smooth" onClick={handlePickFile}>
                <Paperclip className="size-4" />
            </Button>
            <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/*,video/mp4,video/webm,video/quicktime,application/pdf,.doc,.docx"
                onChange={handleFileChange}
            />

            <div className="flex-1 relative">
                <Input value={value}
                       onKeyDown={handleKeyDown}
                       onChange={(e) => setValue(e.target.value)}
                       placeholder="Soạn tin nhắn..."
                       className="pr-20 h-9 bg-white border-border/50 focus:border-primary/50 transition-smooth resize-none"
                >
                </Input>
                <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center gap-1">
                    <Button asChild variant="ghost" size="icon" className="size-8 hover:bg-primary/10 transition-smooth" >
                        <div>
                            <Suspense fallback={null}>
                                <EmojiPicker onChange={(emoji: string) => setValue(`${value}${emoji}`)} />
                            </Suspense>
                        </div>
                    </Button>
                </div>
            </div>

            <Button className="bg-gradient-chat hover:shadow-glow transition-smooth hover:scale-105" 
            disabled={!value.trim()} onClick={sendMessage}>
                <Send className="size-4 text-white"/>
            </Button>
        </div>
    )
}