import { api } from "@/shared/lib/axios";
import type { CallHistoryResponse, CallResponse } from "@/shared/types/call";

export const callService = {
    async startCall(conversationId: string, type: "audio" | "video"): Promise<CallResponse> {
        const res = await api.post<CallResponse>("/calls/start", { conversationId, type });
        return res.data;
    },

    async joinCall(callId: string): Promise<CallResponse> {
        const res = await api.post<CallResponse>(`/calls/${callId}/join`);
        return res.data;
    },

    async leaveCall(callId: string): Promise<CallResponse> {
        const res = await api.post<CallResponse>(`/calls/${callId}/leave`);
        return res.data;
    },

    async rejectCall(callId: string): Promise<CallResponse> {
        const res = await api.post<CallResponse>(`/calls/${callId}/reject`);
        return res.data;
    },

    async endCall(callId: string): Promise<CallResponse> {
        const res = await api.post<CallResponse>(`/calls/${callId}/end`);
        return res.data;
    },

    async getCallHistory(conversationId: string, cursor?: string): Promise<CallHistoryResponse> {
        const res = await api.get<CallHistoryResponse>(
            `/calls/conversation/${conversationId}`,
            cursor ? { params: { cursor } } : undefined,
        );
        return res.data;
    },

    async getCallDetail(callId: string): Promise<CallResponse> {
        const res = await api.get<CallResponse>(`/calls/${callId}`);
        return res.data;
    },
};
