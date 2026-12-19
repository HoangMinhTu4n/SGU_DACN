import type { User } from "@/shared/types/user";

export interface Participant {
  _id: string;
  user: User;
  avatarUrl?: string | null;
  joinedAt: string;
  role?: "admin" | "member";
}

export interface SeenUser {
  _id: string;
  displayName?: string;
  avatarUrl?: string | null;
}

export interface Group {
  name: string;
  createdBy: string;
}

export interface LastMessage {
  _id: string;
  content: string;
  createdAt: string;
  sender: {
    _id: string;
    displayName: string;
    avatarUrl?: string | null;
  };
}

export interface Conversation {
  _id: string;
  type: "private" | "group";
  group: Group;
  participants: Participant[];
  lastMessageAt: string;
  seenby: SeenUser[];
  lastMessage: LastMessage | null;
  unreadCount: Record<string, number>; // key = userId, value = unread count
  createdAt: string;
  updatedAt: string;
}

export interface ConversationResponse {
  conversations: Conversation[];
  /** <ISO date>|<24-hex objectId>, null khi hết trang. Backward compat: có thể thiếu. */
  nextCursor?: string | null;
}

/** Service luôn normalize nextCursor về string | null. */
export interface ConversationPageResponse extends ConversationResponse {
  nextCursor: string | null;
}

export interface FetchConversationsArgs {
  limit?: number;
  cursor?: string;
  /** false = nối thêm page; mặc định true = thay danh sách. */
  reset?: boolean;
}

export interface Message {
  _id: string;
  conversationId: string;
  senderId: string;
  content: string | null;
  type?: "text" | "image" | "file" | "video" | "audio";
  fileName?: string | null;
  fileSize?: number | null;
  fileUrl?: string | null;
  mimeType?: string | null;
  isRecalled?: boolean;
  recalledAt?: string | null;
  updatedAt?: string | null;
  createdAt: string;
  isOwn?: boolean;
}

