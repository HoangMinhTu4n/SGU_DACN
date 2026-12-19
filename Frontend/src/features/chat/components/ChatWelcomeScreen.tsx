import { MessageCircle } from "lucide-react";
import { useChatStore } from "@/features/chat/store/useChatStore";

export const ChatWelcomeScreen = () => {
    const hasConversations = useChatStore((state) => state.conversations.length > 0);

    return (
        <div className="flex flex-1 items-center justify-center bg-muted/40 px-6 text-center">
            <div className="max-w-xs">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
                    <MessageCircle className="size-6" />
                </span>
                <h2 className="mt-4 text-xl font-semibold tracking-tight">
                    {hasConversations ? "Chọn một hội thoại" : "Bắt đầu trò chuyện"}
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {hasConversations ? "Tin nhắn của hội thoại sẽ hiện ở đây." : "Thêm bạn bè hoặc tạo nhóm từ thanh hội thoại."}
                </p>
            </div>
        </div>
    );
};
