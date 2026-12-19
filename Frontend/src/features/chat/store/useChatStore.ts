import { logger } from "@/shared/lib/logger";
import {
    getPageTypeHint,
    isCursorIgnored,
    isRepeatedCursor,
    mergeConversationPage,
    parseConversationCursor,
    sortConversationsNewestFirst,
} from "@/shared/lib/conversationPagination";
import {create} from "zustand";
import {persist} from "zustand/middleware";
import type { ChatState } from "@/shared/types/store";
import { chatService } from "@/features/chat/services/chatService";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useSocketStore } from "@/app/store/useSocketStore";

// Nhận diện summary cuộc gọi ở một nơi duy nhất; UI chỉ đọc cờ metadata.
// TODO: thay regex bằng cờ do backend trả về khi API hỗ trợ.
const CALL_SUMMARY_PATTERN = /^Cuộc gọi (video|audio) (đã kết thúc|bị lỡ)$/;
const isCallSummaryContent = (content?: string | null) =>
    Boolean(content && CALL_SUMMARY_PATTERN.test(content.trim()));

export const useChatStore = create<ChatState>()(
    persist(
        (set, get) => ({
            conversations: [],
            messages: {},
            callMessageIds: {},
            markCallMessage: (messageId) =>
                set((state) => ({ callMessageIds: { ...state.callMessageIds, [messageId]: true } })),
            activeConversationId: null,
            // ChatPage bật cờ này khi mount: store không đọc window.location.
            isChatActive: false,
            convoLoading: false, // trạng thái loading của hội thoại
            conversationCursor: null,
            conversationsHasMore: false,
            lastPageTypeHint: null, // danh sách nào nên hiện "Xem thêm"
            convoLoadingMore: false, // loading riêng cho "xem thêm" (không nháy skeleton)
            messagesLoading: false, // trạng thái loading của tin nhắn trong hội thoại
            loading: false, // trạng thái loading chung cho cả hội thoại và tin nhắn

            setActiveConversation: (id) => set({ activeConversationId: id }),
            setChatActive: (active) => set({ isChatActive: active }),
            reset: () => {
                set({
                    conversations: [],
                    messages: {},
                    callMessageIds: {},
                    activeConversationId: null,
                    isChatActive: false,
                    convoLoading: false,
                    conversationCursor: null,
                    conversationsHasMore: false,
                    lastPageTypeHint: null,
                    convoLoadingMore: false,
                    messagesLoading: false,
                });
            },
            fetchConversations: async (args = {}) => {
                const { reset: shouldReset = true, limit } = args;
                const loadingMore = shouldReset === false;
                const requestedCursor = (loadingMore ? (args.cursor ?? get().conversationCursor) : undefined) ?? null;

                // Cursor sai format sẽ bị backend bỏ qua: dừng ngay, không fetch page đầu lại.
                if (requestedCursor && !parseConversationCursor(requestedCursor)) {
                    set({ conversationsHasMore: false, convoLoadingMore: false });
                    return;
                }

                set(loadingMore ? { convoLoadingMore: true } : { convoLoading: true });

                try {
                    const { conversations: fetched, nextCursor } = await chatService.fetchConversations({
                        ...(limit !== undefined ? { limit } : {}),
                        ...(requestedCursor ? { cursor: requestedCursor } : {}),
                    });

                    // Server trả lại cursor cũ, hoặc trả page đầu bất chấp cursor → hết trang.
                    if (
                        isRepeatedCursor(requestedCursor, nextCursor)
                        || (loadingMore && isCursorIgnored(requestedCursor, fetched))
                    ) {
                        set({
                            conversationsHasMore: false,
                            convoLoading: false,
                            convoLoadingMore: false,
                        });
                        return;
                    }

                    set((state) => ({
                        conversations: sortConversationsNewestFirst(
                            loadingMore
                                ? mergeConversationPage(state.conversations, fetched)
                                : fetched,
                        ),
                        conversationCursor: nextCursor,
                        conversationsHasMore: nextCursor !== null,
                        lastPageTypeHint: getPageTypeHint(fetched),
                        convoLoading: false,
                        convoLoadingMore: false,
                    }));
                } catch (error) {
                    logger.error("Lấy danh sách cuộc trò chuyện thất bại", error);
                    set({ convoLoading: false, convoLoadingMore: false });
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
                    }));
                    const callFlags = processed.reduce<Record<string, boolean>>((acc, msg) => {
                        if (isCallSummaryContent(msg.content)) acc[msg._id] = true;
                        return acc;
                    }, {});

                    set((state) => {
                        const prev = state.messages[convoId]?.items ?? [];
                        const existingIds = new Set(prev.map((message) => message._id));
                        const merged = [...processed.filter((message) => !existingIds.has(message._id)), ...prev];
                        return {
                            messages: {
                                ...state.messages,
                                [convoId]: {
                                    items: merged,
                                    hasMore: !!cursor,
                                    nextCursor: cursor ?? null,
                                },
                            },
                            callMessageIds: { ...state.callMessageIds, ...callFlags },
                        };
                    });
                } catch (error) {
                    logger.error("Lấy tin nhắn thất bại", error);

                } finally {
                    set({ messagesLoading: false });
                }
            },
            sendPrivateMessage: async (receiverId, content, type, conversationId) => {
                try {
                    const {activeConversationId} = get();
                    const targetConversationId = conversationId ?? activeConversationId ?? undefined;
                    const message = await chatService.sendPrivateMessage(receiverId, content, type, targetConversationId);
                    await get().addMessage(message);
                    set((state)=>(
                        {
                            conversations: state.conversations.map((c) => c._id === targetConversationId ? {...c, seenby: []} : c),
                        }
                    ));
                    return message;
                } catch (error) {
                    logger.error("Gửi tin nhắn trực tiếp thất bại", error);
                }
            },
            sendGroupMessage: async (conversationId, content, type) => {
                try {
                    const message = await chatService.sendGroupMessage(conversationId, content, type);
                    await get().addMessage(message);
                    set((state)=>({
                        conversations: state.conversations.map((c) => c._id === conversationId ? {...c, seenby: []} : c),
                    }));
                    return message;
                } catch (error) {
                    logger.error("Gửi tin nhắn nhóm thất bại", error);
                }
            },
            sendPrivateFile: async (receiverId, file, conversationId, content, onProgress) => {
                try {
                    const {activeConversationId} = get();
                    const targetConversationId = conversationId ?? activeConversationId ?? undefined;
                    await chatService.sendPrivateFile(receiverId, file, targetConversationId, content, onProgress);
                    set((state)=>(
                        {
                            conversations: state.conversations.map((c) => c._id === targetConversationId ? {...c, seenby: []} : c),
                        }
                    ));
                } catch (error) {
                    logger.error("Gửi file tin nhắn trực tiếp thất bại", error);
                    throw error;
                }
            },
            sendGroupFile: async (conversationId, file, content, onProgress) => {
                try {
                    await chatService.sendGroupFile(conversationId, file, content, onProgress);
                    set((state)=>(
                        {
                            conversations: state.conversations.map((c) => c._id === conversationId ? {...c, seenby: []} : c),
                        }
                    ));
                } catch (error) {
                    logger.error("Gửi file tin nhắn nhóm thất bại", error);
                    throw error;
                }
            },
            addMessage: async (message) => {
                try {
                    const {user} = useAuthStore.getState();
                    const {fetchMessages} = get();
                    
                    message.isOwn = message.senderId === user?._id;

                    const convoId = message.conversationId;
                    // Bucket rỗng đã tải vẫn hợp lệ: HTTP ack phải hiện ngay, không chờ tải lại.
                    if (!get().messages[convoId]) {
                        await fetchMessages(convoId);
                    }

                    set((state) => {
                        const prevItems = state.messages[convoId]?.items ?? [];
                        if(prevItems.some((m) => m._id === message._id)){
                            return state; // đã có tin nhắn này trong store rồi, không thêm nữa
                        }

                        return{
                            messages: {
                                ...state.messages,
                                [convoId]:{
                                    items: [...prevItems, message],
                                    hasMore: state.messages[convoId]?.hasMore ?? false,
                                    nextCursor: state.messages[convoId]?.nextCursor ?? null,
                                },
                            },
                            callMessageIds: isCallSummaryContent(message.content)
                                ? { ...state.callMessageIds, [message._id]: true }
                                : state.callMessageIds,
                        };
                    });
                } catch (error) {
                    logger.error("Lỗi xảy ra khi thêm tin nhắn vào store", error);
                }
            },
            applyMessageUpdate: (message, conversation) => {
                if (!message?._id || !message.conversationId) {
                    return;
                }

                const convoId = message.conversationId;

                set((state) => {
                    const prevBucket = state.messages[convoId];
                    const updatedItems = prevBucket
                        ? prevBucket.items.map((item) =>
                            item._id === message._id ? { ...item, ...message } : item
                        )
                        : null;

                    const updatedConversations = state.conversations.map((c) => {
                        if (c._id !== convoId) {
                            return c;
                        }

                        const shouldUpdateLastMessage = c.lastMessage?._id === message._id;

                        return {
                            ...c,
                            ...(conversation ? { ...conversation } : {}),
                            lastMessage: shouldUpdateLastMessage && c.lastMessage
                                ? {
                                    ...c.lastMessage,
                                    content: message.content ?? c.lastMessage.content,
                                }
                                : c.lastMessage,
                        };
                    });

                    return {
                        messages: prevBucket
                            ? {
                                ...state.messages,
                                [convoId]: {
                                    ...prevBucket,
                                    items: updatedItems ?? prevBucket.items,
                                },
                            }
                            : state.messages,
                        conversations: updatedConversations,
                    };
                });
            },
            recallMessage: async (messageId, conversationId) => {
                try {
                    const { message, conversation } = await chatService.recallMessage(messageId);
                    if (message) {
                        get().applyMessageUpdate(message, conversation);
                    }

                    if (!message && conversationId) {
                        get().applyMessageUpdate({
                            _id: messageId,
                            conversationId,
                            senderId: useAuthStore.getState().user?._id ?? "",
                            content: "Tin nhắn đã bị thu hồi",
                            isRecalled: true,
                            createdAt: new Date().toISOString(),
                        });
                    }
                } catch (error) {
                    logger.error("Không thể thu hồi tin nhắn", error);
                    throw error;
                }
            },
            updateConversation: (conversation) => {
                set((state) => {
                    const exists = state.conversations.some((c) => c._id === conversation._id);
                    const conversations = exists
                        ? state.conversations.map((c) => c._id === conversation._id ? {...c, ...conversation} : c)
                        : [conversation, ...state.conversations];
                    return { conversations: sortConversationsNewestFirst(conversations) };
                });
            },
            applyRealtimeUserProfile: (conversationId, user) => {
                set((state) => ({
                    conversations: state.conversations.map((conversation) => {
                        if (conversation._id !== conversationId) {
                            return conversation;
                        }

                        const updatedParticipants = conversation.participants?.map((participant) => {
                            if (participant.user._id !== user._id) {
                                return participant;
                            }

                            const updatedUser = {
                                ...participant.user,
                                ...(user.displayName !== undefined ? { displayName: user.displayName } : {}),
                                ...(user.username !== undefined ? { username: user.username } : {}),
                            };

                            if (user.avatarUrl !== undefined) {
                                if (user.avatarUrl === null) delete updatedUser.avatarUrl;
                                else updatedUser.avatarUrl = user.avatarUrl;
                            }

                            return { ...participant, user: updatedUser };
                        });

                        const updatedSeenBy = conversation.seenby?.map((seenUser) => {
                            if (seenUser._id !== user._id) {
                                return seenUser;
                            }

                            return {
                                ...seenUser,
                                ...(user.displayName !== undefined ? { displayName: user.displayName } : {}),
                                ...(user.avatarUrl !== undefined ? { avatarUrl: user.avatarUrl } : {}),
                            };
                        });

                        const senderId = conversation.lastMessage?.sender?._id;
                        const shouldUpdateLastMessageSender = Boolean(senderId && senderId === user._id);
                        const updatedLastMessage = shouldUpdateLastMessageSender && conversation.lastMessage
                            ? {
                                ...conversation.lastMessage,
                                sender: {
                                    ...conversation.lastMessage.sender,
                                    ...(user.displayName !== undefined ? { displayName: user.displayName } : {}),
                                    ...(user.avatarUrl !== undefined ? { avatarUrl: user.avatarUrl } : {}),
                                },
                            }
                            : conversation.lastMessage;

                        return {
                            ...conversation,
                            participants: updatedParticipants,
                            seenby: updatedSeenBy,
                            lastMessage: updatedLastMessage,
                        };
                    }),
                }));
            },
            markAsSeen: async (conversationId, force = false) => {
                try {
                   if (!get().isChatActive) {
                       return;
                   }

                   const {user} = useAuthStore.getState();
                   const {activeConversationId, conversations} = get();
                   const targetConversationId = conversationId ?? activeConversationId;

                   if(!targetConversationId || !user){
                    return;
                   }

                   const convo = conversations.find((c) => c._id === targetConversationId);

                    if(!convo){
                        return;
                    }

                    if(!force && (convo.unreadCount?.[user._id] ?? 0) === 0){
                        return;
                    }

                    await chatService.markAsSeen(targetConversationId);

                    set((state) => ({
                        conversations: state.conversations.map((c) => (
                            c._id === targetConversationId && c.lastMessage ? {
                                ...c,
                                unreadCount: {
                                    ...c.unreadCount,
                                    [user._id]: 0,
                                }
                            }
                            : c
                        ))
                    }));
                    
                } catch (error) {
                    logger.error("Lỗi xảy ra khi gọi markAsSeen trong store", error);
                }
            },
            addConvo: (convo) => {
                set((state) => {
                    const exists = state.conversations.some((c) => c._id.toString() === convo._id.toString());

                    return {
                        conversations: exists
                        ? state.conversations
                        : sortConversationsNewestFirst([convo, ...state.conversations]),
                        // activeConversationId: convo._id,
                    }
                });
            },
            removeConversation: (conversationId) => {
                set((state) => {
                    const remainingMessages = { ...state.messages };
                    delete remainingMessages[conversationId];
                    return {
                        conversations: state.conversations.filter((c) => c._id !== conversationId),
                        messages: remainingMessages,
                        activeConversationId:
                            state.activeConversationId === conversationId ? null : state.activeConversationId,
                    };
                });
            },
            createConversation: async (type, name, memberIds) => {
                try {
                    set({ loading: true });
                    const recipientId = memberIds?.[0];
                    const existing = type === "private" && recipientId
                        ? get().conversations.find((conversation) =>
                            conversation.type === "private" &&
                            conversation.participants.some(({ user }) => user._id === recipientId),
                        )
                        : undefined;

                    if (existing) {
                        get().setActiveConversation(existing._id);
                        if (!get().messages[existing._id]) await get().fetchMessages(existing._id);
                        return;
                    }
                    const conversation = await chatService.createConversation(type, name, memberIds);
                    get().addConvo(conversation);
                    get().setActiveConversation(conversation._id);
                    useSocketStore.getState().socket?.emit("join-conversation", conversation._id);
                    if (!get().messages[conversation._id]) await get().fetchMessages(conversation._id);
                } catch (error) {
                    logger.error("Lỗi xảy ra khi tạo cuộc trò chuyện mới", error);
                } finally {
                    set({ loading: false });
                }
            },
            addGroupMembers: async (conversationId, memberIds) => {
                try {
                    set({ loading: true });
                    const conversation = await chatService.addGroupMembers(conversationId, memberIds);
                    if (conversation) {
                        get().updateConversation(conversation);
                    }
                    return conversation;
                } catch (error) {
                    logger.error("Lỗi xảy ra khi thêm thành viên vào nhóm", error);
                    return undefined;
                } finally {
                    set({ loading: false });
                }
            },
            leaveGroup: async (conversationId) => {
                try {
                    set({ loading: true });
                    await chatService.leaveGroup(conversationId);
                    useSocketStore.getState().socket?.emit("leave-conversation", conversationId);
                    get().removeConversation(conversationId);
                } catch (error) {
                    logger.error("Lỗi xảy ra khi rời nhóm", error);
                    throw error;
                } finally {
                    set({ loading: false });
                }
            },
            deleteConversation: async (conversationId) => {
                try {
                    set({ loading: true });
                    await chatService.deleteConversation(conversationId);
                    get().removeConversation(conversationId);
                } catch (error) {
                    logger.error("Lỗi xảy ra khi xóa cuộc hội thoại", error);
                    throw error;
                } finally {
                    set({ loading: false });
                }
            },
        }),
        {
            name: "chat-storage",
            partialize: (state) => ({conversations: state.conversations, activeConversationId: state.activeConversationId})
        }
    )
)
