import type { Friend, FriendRequest, UpdateUserProfilePayload, User } from "@/shared/types/user";
import type { Conversation, FetchConversationsArgs, Message } from "@/shared/types/chat";
import type { Socket } from "socket.io-client";

export interface AuthState {
    accessToken: string | null;
    user: User | null;
    loading: boolean;
    /** Cờ cho ForceLogoutHandler redirect một lần, kể cả khi event lặp/multi-tab. */
    forceLoggedOut: boolean;

    setAccessToken: (accessToken: string | null) => void;

    setUser: (user: User) => void;

    clearState: () => void;
    /** Xử lý sự kiện force-logout từ socket: đồng bộ, không gọi REST. */
    triggerForceLogout: () => void;

    signUp: (username: string, password: string, email: string, firstName: string, lastName: string) => Promise<void>;

    signIn: (username: string, password: string) => Promise<void>;

    signOut: () => Promise<void>;

    fetchMe: () => Promise<void>;
    refresh: () => Promise<void>;

}

export interface ThemeState {
    isDarkMode: boolean;
    toggleTheme: () => void;
    setTheme: (isDarkMode: boolean) => void;
}

export interface ChatState {
    conversations: Conversation[];
    messages: Record<string, {
        items: Message[];
        hasMore: boolean; // infinite scroll 
        nextCursor?: string | null; // phân trang
    }>;
    // Đánh dấu tin nhắn là summary cuộc gọi mà không phải regex trong UI.
    callMessageIds: Record<string, boolean>;
    markCallMessage: (messageId: string) => void;
    activeConversationId: string | null;
    /** Chỉ bật khi ChatPage mount; thay cho window.location.pathname trong store. */
    isChatActive: boolean;
    setChatActive: (active: boolean) => void;
    convoLoading: boolean;
    conversationCursor: string | null;
    conversationsHasMore: boolean;
    /** Type của item cuối page: chỉ danh sách đó hiện nút "Xem thêm". */
    lastPageTypeHint: Conversation["type"] | null;
    convoLoadingMore: boolean;
    messagesLoading: boolean;
    loading: boolean;
    reset: () => void;

    setActiveConversation: (id: string | null) => void;
    fetchConversations: (args?: FetchConversationsArgs) => Promise<void>;
    fetchMessages: (conversationId?: string) => Promise<void>;
    sendPrivateMessage: (receiverId: string, content: string, type?: string, conversationId?: string) => Promise<Message | undefined>;
    sendGroupMessage: (conversationId: string, content: string, type?: string) => Promise<Message | undefined>; 
    sendPrivateFile: (receiverId: string, file: File, conversationId?: string, content?: string, onProgress?: (percent: number | null) => void) => Promise<void>;
    sendGroupFile: (conversationId: string, file: File, content?: string, onProgress?: (percent: number | null) => void) => Promise<void>;
    // thêm tin nhắn vào store 
    addMessage: (message: Message) => Promise<void>;
    recallMessage: (messageId: string, conversationId: string) => Promise<void>;
    applyMessageUpdate: (message: Message, conversation?: Partial<Conversation> | null) => void;
    // cập nhật convo
    updateConversation: (conversation: Conversation) => void;
    applyRealtimeUserProfile: (conversationId: string, user: { _id: string; displayName?: string; username?: string; avatarUrl?: string | null }) => void;
    markAsSeen: (conversationId?: string, force?: boolean) => Promise<void>;
    addConvo: (convo: Conversation) => void;
    removeConversation: (conversationId: string) => void;
    createConversation: (type: "private" | "group", name?: string, memberIds?: string[]) => Promise<void>;
    addGroupMembers: (conversationId: string, memberIds: string[]) => Promise<Conversation | undefined>;
    deleteConversation: (conversationId: string) => Promise<void>;
    leaveGroup: (conversationId: string) => Promise<void>;
}

export interface SocketState {
    socket: Socket | null;
    onlineUsers: string[]; // danh sách userId đang online
    connectSocket: () => void;
    disconnectSocket: () => void;
}

export interface FriendState{
    friends: Friend[];
    loading: boolean;
    receivedList: FriendRequest[];
    sentList: FriendRequest[];
    blockedUsers: string[];
    blockedByUsers: string[];
    searchByUsername: (username: string) => Promise<User | null>;
    addFriend: (to: string, message?: string) => Promise<string>;
    getAllFriendRequest: () => Promise<void>;
    acceptRequest: (requestId: string) => Promise<boolean | undefined>;
    rejectRequest: (requestId: string) => Promise<void>;
    cancelSentRequest: (requestId: string) => Promise<void>;
    getFriendList: () => Promise<void>;
    removeFriend: (friendId: string) => Promise<void>;
    getBlockedList: () => Promise<void>;
    blockUser: (friendId: string) => Promise<void>;
    unblockUser: (friendId: string) => Promise<void>;
}

export interface UserState{
    updateAvatarUrl: (formData: FormData) => Promise<void>;
    updateUserProfile: (payload: UpdateUserProfilePayload) => Promise<void>;
}