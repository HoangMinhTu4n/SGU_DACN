import type { User } from "@/shared/types/user";

export interface CallParticipant {
    _id: string;
    callId: string;
    userId: User;
    status: "invited" | "ringing" | "joined" | "left" | "rejected" | "missed";
    joinedAt?: string;
    leftAt?: string;
}

export interface Call {
    _id: string;
    callBy: string;
    ConversationId: string;
    type: "audio" | "video";
    status: "initiated" | "ringing" | "ongoing" | "ended";
    roomId: string;
    startTime?: string;
    endTime?: string;
    participants: CallParticipant[];
    createdAt: string;
    updatedAt: string;
}

export interface CallResponse {
    call: Call;
}

export interface CallHistoryResponse {
    calls: Call[];
    nextCursor?: string | null;
}
