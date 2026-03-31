import {create} from "zustand";
import {persist} from "zustand/middleware";
import type { ChatState } from "@/types/store";
import { chatService } from "@/services/chatService";
import { useAuthStore } from "./useAuthStore";

export const useChatStore = create<ChatState>()(
    persist(
        (set, get) => ({
            conversations: [],
            messages: {},
            activeConversationId: null,
            convoLoading: false, // trạng thái loading của hội thoại
            messagesLoading: false, // trạng thái loading của tin nhắn trong hội thoại

            setActiveConversation: (id) => set({ activeConversationId: id }),
            reset: () => {
                set({
                    conversations: [],
                    messages: {},
                    activeConversationId: null,
                    convoLoading: false,
                    messagesLoading: false,
                });
            },
            fetchConversations: async () => {
                try {
                    set({ convoLoading: true });
                    const { conversations } = await chatService.fetchConversations();
                    set({ conversations, convoLoading: false });
                } catch (error) {
                    console.error("Lấy danh sách cuộc trò chuyện thất bại", error);
                    set({ convoLoading: false });
                }
            },
            fetchMessages: async (conversationId) => {
                const { activeConversationId, messages } = get();
                const {user} = useAuthStore.getState();

                const convoId = conversationId ?? activeConversationId;

                if(!convoId){
                    return;
                }

                const current = messages?.[convoId];
                const nextCursor = current?.nextCursor === undefined ? "" : current.nextCursor;

                if(nextCursor === null){
                    return; // đã hết dữ liệu tin nhắn trong cuộc hội thoại
                }

                set({ messagesLoading: true });
                try {
                    const {messages: fetched, cursor} = await chatService.fetchMessages(convoId,nextCursor);
                    const processed = fetched.map((msg) => ({
                        ...msg,
                        isOwn: msg.senderId === user?._id,
                    }))

                    set((state) => {
                        const prev = state.messages[convoId]?.items ?? [];
                        const merged = prev.length > 0 ? [...processed, ...prev] : processed; // nếu đã có tin nhắn trước đó thì ghép ngược lại để đúng thứ tự
                        return {
                            ...state.messages,
                            [convoId]:{
                                items: merged,
                                hasMore: !!cursor,
                                nextCursor: cursor ?? null,
                            }
                        }
                    })
                } catch (error) {
                    console.error("Lấy tin nhắn thất bại", error);

                } finally {
                    set({ messagesLoading: false });
                }
            },
        }),
        {
            name: "chat-storage",
            partialize: (state) => ({conversations: state.conversations})
        }
    )
)
