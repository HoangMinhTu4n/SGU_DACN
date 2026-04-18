import api from "@/lib/axios";
import type { CallHistoryResponse, CallResponse } from "@/types/call";

export const callService = {
    async startCall(conversationId: string, type: "audio" | "video"): Promise<CallResponse> {
        const res = await api.post("/calls/start", {
            conversationId,
            type,
        });
        return res.data;
    },

    async joinCall(callId: string): Promise<CallResponse> {
        const res = await api.post(`/calls/${callId}/join`);
        return res.data;
    },

    async leaveCall(callId: string): Promise<CallResponse> {
        const res = await api.post(`/calls/${callId}/leave`);
        return res.data;
    },

    async rejectCall(callId: string): Promise<CallResponse> {
        const res = await api.post(`/calls/${callId}/reject`);
        return res.data;
    },

    async endCall(callId: string): Promise<CallResponse> {
        const res = await api.post(`/calls/${callId}/end`);
        return res.data;
    },

    async getCallHistory(conversationId: string, cursor?: string): Promise<CallHistoryResponse> {
        const params = new URLSearchParams();
        if (cursor) {
            params.append("cursor", cursor);
        }
        const query = params.toString();
        const res = await api.get(`/calls/conversation/${conversationId}${query ? `?${query}` : ""}`);
        return res.data;
    },

    async getCallDetail(callId: string): Promise<CallResponse> {
        const res = await api.get(`/calls/${callId}`);
        return res.data;
    },
};
