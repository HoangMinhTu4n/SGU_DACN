import { useAuthStore } from "@/stores/useAuthStore";
import type { Conversation } from "@/types/chat";
import { useState } from "react";
import { Button } from "../ui/button";
import { ImagePlus, Send } from "lucide-react";
import { Input } from "../ui/input";
import { EmojiPicker } from "./EmojiPicker";
import { useChatStore } from "@/stores/useChatStore";
import { toast } from "sonner";

export const MessageInput = ({selectedConvo}: {selectedConvo: Conversation}) => {
    const {user} = useAuthStore();
    const {sendPrivateMessage, sendGroupMessage} = useChatStore();
    const [value, setValue] = useState("");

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



    return (
        <div className="flex items-center gap-2 p-3 min-h-14 bg-background">
            <Button variant="ghost" size="icon" className="hover:bg-primary/10 transition-smooth">
                <ImagePlus className="size-4" />
            </Button>

            <div className="flex-1 relative">
                <Input value={value}
                       onKeyPress={handleKeyDown}
                       onChange={(e) => setValue(e.target.value)}
                       placeholder="Soạn tin nhắn..."
                       className="pr-20 h-9 bg-white border-border/50 focus:border-primary/50 transition-smooth resize-none"
                >
                </Input>
                <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex items-center gap-1">
                    <Button asChild variant="ghost" size="icon" className="size-8 hover:bg-primary/10 transition-smooth" >
                        <div>
                            <EmojiPicker onChange={(emoji: string) => setValue(`${value}${emoji}`)} />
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