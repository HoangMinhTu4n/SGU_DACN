import type { User } from "./user";
import type { Conversation } from "./chat";
import type { Message } from "react-hook-form";

export interface AuthState {
    accessToken: string | null;
    user: User | null;
    loading: boolean;

    setAccessToken: (accessToken: string | null) => void;

    clearState: () => void;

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
    activeConversationId: string | null;
    convoLoading: boolean;
    messagesLoading: boolean;
    reset: () => void;

    setActiveConversation: (id: string | null) => void;
    fetchConversations: () => Promise<void>;
    fetchMessages: (conversationId?: string) => Promise<void>;
    }