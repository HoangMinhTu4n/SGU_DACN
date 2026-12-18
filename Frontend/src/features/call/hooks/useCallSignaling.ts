import { useEffect } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { Socket } from "socket.io-client";
import { logger } from "@/shared/lib/logger";
import { shouldSendCallSummary } from "@/shared/lib/callSessionGuards";
import { callService } from "@/features/call/services/callService";
import type { Call } from "@/shared/types/call";
import { useAuthStore } from "@/features/auth/store/useAuthStore";

type MediaStateMap = Record<string, { micOn: boolean; cameraOn: boolean }>;

export interface CallSignalingParams {
    call: Call | null;
    direction: string;
    socket: Socket | null;
    type?: "audio" | "video" | undefined;
    isMakingOfferRef: RefObject<boolean>;
    pendingIceCandidatesRef: RefObject<RTCIceCandidateInit[]>;
    attachLocalStream: () => Promise<MediaStream | null>;
    setupPeerConnection: () => RTCPeerConnection;
    flushPendingIceCandidates: (pc: RTCPeerConnection) => Promise<void>;
    sendMediaState: (micOn: boolean, cameraOn: boolean) => void;
    syncLocalMediaState: (stream: MediaStream | null) => { micOn: boolean; cameraOn: boolean };
    cleanupMedia: () => void;
    sendCallSummaryMessage: (call: Call) => Promise<void>;
    setCall: Dispatch<SetStateAction<Call | null>>;
    setError: Dispatch<SetStateAction<string | null>>;
    setInfoMessage: Dispatch<SetStateAction<string | null>>;
    setRemoteMediaStateMap: Dispatch<SetStateAction<MediaStateMap>>;
}

interface SignalPayload {
    roomId?: string;
    type: string;
    data?: RTCSessionDescriptionInit | RTCIceCandidateInit | null;
    fromUserId?: string;
}

/** Signaling cho 1 room: join, offer/answer/ICE, trạng thái media, join/reject/end/left. */
export const useCallSignaling = (params: CallSignalingParams) => {
    const {
        call, direction, socket, type,
        isMakingOfferRef, pendingIceCandidatesRef,
        attachLocalStream, setupPeerConnection, flushPendingIceCandidates,
        sendMediaState, syncLocalMediaState, cleanupMedia, sendCallSummaryMessage,
        setCall, setError, setInfoMessage, setRemoteMediaStateMap,
    } = params;

    const ended = call?.status === "ended";
    const joined = call?.participants?.some((participant) =>
        participant.userId?._id === useAuthStore.getState().user?._id && participant.status === "joined");

    useEffect(() => {
        if (!call?.roomId || !socket || ended || !joined) return;

        let isActive = true;

        const initMedia = async () => {
            try {
                const stream = await attachLocalStream();
                if (!isActive) return;

                socket.emit("call:join-room", call.roomId);
                socket.emit("call:signal", { roomId: call.roomId, type: "ready" });
                const localState = syncLocalMediaState(stream);
                sendMediaState(localState.micOn, localState.cameraOn);
                // Người nhận có thể gửi ready trước khi người gọi vào room.
                // Chủ động offer sau khi local media sẵn sàng để không phụ thuộc thứ tự tải hai cửa sổ.
                await maybeCreateOffer();
            } catch (err) {
                if (!isActive) return;
                logger.error("Không thể truy cập thiết bị media", err);
                setError("Không thể truy cập micro/camera.");
            }
        };

        const maybeCreateOffer = async (forceResendCurrentOffer = false) => {
            if (!socket || !call?.roomId || direction !== "outgoing") return;

            const pc = setupPeerConnection();

            if (pc.localDescription?.type === "offer") {
                if (forceResendCurrentOffer || pc.signalingState === "have-local-offer") {
                    socket.emit("call:signal", {
                        roomId: call.roomId,
                        type: "offer",
                        data: pc.localDescription,
                    });
                }
                return;
            }

            if (isMakingOfferRef.current) return;
            if (pc.signalingState !== "stable") return;
            if (pc.remoteDescription) return;

            try {
                isMakingOfferRef.current = true;
                await attachLocalStream();
                const offer = await pc.createOffer();
                if (pc.signalingState !== "stable") return;
                await pc.setLocalDescription(offer);
                socket.emit("call:signal", { roomId: call.roomId, type: "offer", data: offer });
            } catch (err) {
                logger.error("Không thể tạo/gửi offer", err);
                isMakingOfferRef.current = false;
            }
        };

        void initMedia();

        const handleSignal = async (payload: SignalPayload) => {
            if (!payload || payload.roomId !== call.roomId) return;

            const currentUserId = useAuthStore.getState().user?._id;
            if (payload.fromUserId && currentUserId && payload.fromUserId === currentUserId) return;

            const pc = setupPeerConnection();

            if (payload.type === "ready") {
                await maybeCreateOffer();
                return;
            }

            if (payload.type === "offer") {
                // Offer có thể đến trước khi người nhận được cấp quyền thiết bị.
                await attachLocalStream();
                if (!isActive) return;
                await pc.setRemoteDescription(
                    new RTCSessionDescription(payload.data as RTCSessionDescriptionInit),
                );
                await flushPendingIceCandidates(pc);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit("call:signal", { roomId: call.roomId, type: "answer", data: answer });
                return;
            }

            if (payload.type === "answer") {
                await pc.setRemoteDescription(
                    new RTCSessionDescription(payload.data as RTCSessionDescriptionInit),
                );
                await flushPendingIceCandidates(pc);
                return;
            }

            if (payload.type === "ice" && payload.data) {
                if (pc.remoteDescription) {
                    await pc.addIceCandidate(new RTCIceCandidate(payload.data as RTCIceCandidateInit));
                } else {
                    pendingIceCandidatesRef.current.push(payload.data as RTCIceCandidateInit);
                }
            }
        };

        socket.on("call:signal", handleSignal);

        const handleMedia = (payload: {
            roomId?: string;
            userId?: string;
            micOn?: boolean;
            cameraOn?: boolean;
        }) => {
            if (!payload || payload.roomId !== call.roomId) return;
            if (payload.userId === useAuthStore.getState().user?._id) return;
            if (!payload.userId) return;

            setRemoteMediaStateMap((prev) => ({
                ...prev,
                [payload.userId!]: {
                    micOn: payload.micOn ?? prev[payload.userId!]?.micOn ?? true,
                    cameraOn: payload.cameraOn ?? prev[payload.userId!]?.cameraOn ?? true,
                },
            }));
        };

        const handleJoined = async ({ callId }: { callId: string }) => {
            if (callId !== call._id) return;
            try {
                const res = await callService.getCallDetail(callId);
                setCall(res.call);
                setInfoMessage(null);
                await maybeCreateOffer();
            } catch (err) {
                logger.error("Không thể cập nhật trạng thái cuộc gọi", err);
            }
        };

        const handleRejected = async ({ callId }: { callId: string }) => {
            if (callId !== call._id) return;
            try {
                const res = await callService.getCallDetail(callId);
                setCall(res.call);
            } catch (err) {
                logger.error("Không thể cập nhật trạng thái từ chối", err);
            } finally {
                setInfoMessage("Cuộc gọi đã bị từ chối.");
            }
        };

        const handleEnded = async (payload: { _id?: string; reason?: string }) => {
            if (payload?._id !== call._id) return;

            // Force-logout: session đã bị revoked, không gọi REST (summary/detail).
            if (!shouldSendCallSummary(payload.reason)) {
                setInfoMessage("Phiên đăng nhập đã kết thúc.");
                cleanupMedia();
                return;
            }

            try {
                const res = await callService.getCallDetail(call._id);
                setCall(res.call);
                await sendCallSummaryMessage(res.call);
            } catch (err) {
                logger.error("Không thể cập nhật trạng thái kết thúc", err);
            } finally {
                setInfoMessage("Cuộc gọi đã kết thúc.");
            }
        };

        const handleLeft = async ({ callId }: { callId: string }) => {
            if (callId !== call._id) return;
            try {
                const res = await callService.getCallDetail(callId);
                setCall(res.call);
            } catch (err) {
                logger.error("Không thể cập nhật trạng thái rời cuộc gọi", err);
            }
        };

        socket.on("call:joined", handleJoined);
        socket.on("call:rejected", handleRejected);
        socket.on("call:ended", handleEnded);
        socket.on("call:left", handleLeft);
        socket.on("call:media", handleMedia);

        return () => {
            isActive = false;
            socket.emit("call:leave-room", call.roomId);
            socket.off("call:signal", handleSignal);
            socket.off("call:joined", handleJoined);
            socket.off("call:rejected", handleRejected);
            socket.off("call:ended", handleEnded);
            socket.off("call:left", handleLeft);
            socket.off("call:media", handleMedia);
            cleanupMedia();
        };
    // Helper functions là wrapper mỏng quanh ref ổn định: đưa vào deps sẽ
    // cleanupMedia() giữa chừng và ngắt media đang dùng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [call?.roomId, ended, joined, direction, socket, type]);
};
