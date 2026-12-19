import { logger } from "@/shared/lib/logger";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { callService } from "@/features/call/services/callService";
import type { Call } from "@/shared/types/call";
import { useSocketStore } from "@/app/store/useSocketStore";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useChatStore } from "@/features/chat/store/useChatStore";
import {
    cleanupMedia as cleanupMediaResources,
    getSenderByKind as getSenderByKindUtil,
    handleRemoteVideoLoaded as handleRemoteVideoLoadedUtil,
    setTrackEnabled as setTrackEnabledUtil,
    startAudioLevelMonitor as startAudioLevelMonitorUtil,
    syncLocalMediaState as syncLocalMediaStateUtil,
    updateLocalVideoElement as updateLocalVideoElementUtil,
    updateRemoteVideoAvailability as updateRemoteVideoAvailabilityUtil,
    updateRemoteVideoElement as updateRemoteVideoElementUtil,
    type CallMediaRefs,
} from "@/features/call/utils/callMedia";
import { getIceServers } from "@/features/call/utils/iceServers";
import { sendCallSummaryMessage as sendCallSummaryMessageUtil } from "@/features/call/utils/callSummary";
import { useCallSignaling } from "@/features/call/hooks/useCallSignaling";

export const defaultStatusText: Record<Call["status"], string> = {
    initiated: "Đang khởi tạo",
    ringing: "Đang đổ chuông",
    ongoing: "Đang diễn ra",
    ended: "Đã kết thúc",
};

export const useCallSession = () => {
    const [searchParams] = useSearchParams();
    const [call, setCall] = useState<Call | null>(null);
    const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>("new");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [infoMessage, setInfoMessage] = useState<string | null>(null);
    const [isMicOn, setIsMicOn] = useState(true);
    const [isCameraOn, setIsCameraOn] = useState(true);
    const [isRemoteVideoAvailable, setIsRemoteVideoAvailable] = useState(false);
    const [remoteMediaStateMap, setRemoteMediaStateMap] = useState<Record<string, { micOn: boolean; cameraOn: boolean }>>({});
    const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);
    const [isRemoteSpeaking, setIsRemoteSpeaking] = useState(false);
    const { socket } = useSocketStore();
    const { user } = useAuthStore();
    const { sendPrivateMessage, sendGroupMessage, conversations } = useChatStore();
    const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
    const localStreamRef = useRef<MediaStream | null>(null);
    const mediaRequestRef = useRef<Promise<MediaStream> | null>(null);
    const mediaGenerationRef = useRef(0);
    const remoteStreamRef = useRef<MediaStream | null>(null);
    const localVideoRef = useRef<HTMLVideoElement | null>(null);
    const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
    const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
    const localAudioContextRef = useRef<AudioContext | null>(null);
    const remoteAudioContextRef = useRef<AudioContext | null>(null);
    const localRafRef = useRef<number | null>(null);
    const remoteRafRef = useRef<number | null>(null);
    const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
    const sentCallMessageRef = useRef<Set<string>>(new Set());
    const callMessageSendStateRef = useRef<Record<string, "sending" | "sent">>({});
    const isMakingOfferRef = useRef(false);

    // Wrapper mỏng: giữ call sites gọn, implementation nằm ở callMedia.ts.
    const mediaRefs: CallMediaRefs = {
        peerConnection: peerConnectionRef,
        localStream: localStreamRef,
        remoteStream: remoteStreamRef,
        localVideo: localVideoRef,
        remoteVideo: remoteVideoRef,
        remoteAudio: remoteAudioRef,
        localAudioContext: localAudioContextRef,
        remoteAudioContext: remoteAudioContextRef,
        localRaf: localRafRef,
        remoteRaf: remoteRafRef,
        pendingIceCandidates: pendingIceCandidatesRef,
    };

    const startAudioLevelMonitor = (
        stream: MediaStream | null,
        setSpeaking: (speaking: boolean) => void,
        audioContextRef: React.RefObject<AudioContext | null>,
        rafRef: React.RefObject<number | null>,
    ) => startAudioLevelMonitorUtil(stream, setSpeaking, audioContextRef, rafRef);

    const updateRemoteVideoAvailability = (stream: MediaStream | null) =>
        updateRemoteVideoAvailabilityUtil(stream, setIsRemoteVideoAvailable);

    const updateRemoteVideoElement = (stream: MediaStream | null) =>
        updateRemoteVideoElementUtil(stream, remoteVideoRef, setIsRemoteVideoAvailable);

    const handleRemoteVideoLoaded = () => handleRemoteVideoLoadedUtil(remoteVideoRef);

    const cleanupMedia = () => {
        mediaGenerationRef.current += 1;
        mediaRequestRef.current = null;
        cleanupMediaResources(mediaRefs, setIsRemoteVideoAvailable);
    };

    const syncLocalMediaState = (stream: MediaStream | null) =>
        syncLocalMediaStateUtil(stream, setIsMicOn, setIsCameraOn);

    const setTrackEnabled = (kind: "audio" | "video", enabled: boolean) =>
        setTrackEnabledUtil(localStreamRef, kind, enabled);

    const updateLocalVideoElement = () =>
        updateLocalVideoElementUtil(localStreamRef, localVideoRef);

    const getSenderByKind = (kind: "audio" | "video") =>
        getSenderByKindUtil(peerConnectionRef, kind);

    const conversationId = searchParams.get("conversationId") ?? undefined;
    const type = (searchParams.get("type") as "audio" | "video" | null) ?? undefined;
    const direction = searchParams.get("direction") ?? "outgoing";
    const callIdParam = searchParams.get("callId") ?? undefined;
    const autoJoin = searchParams.get("autoJoin") === "1";

    const title = useMemo(() => {
        if (type === "video") {
            return "Cuộc gọi video";
        }
        return "Cuộc gọi audio";
    }, [type]);

    const localAvatar = useMemo(() => {
        return {
            name: user?.displayName ?? "JoyChat",
            avatarUrl: user?.avatarUrl ?? undefined,
        };
    }, [user]);

    const isCallOwner = useMemo(() => {
        if (!call?.callBy || !user?._id) {
            return false;
        }
        return call.callBy.toString() === user._id.toString();
    }, [call?.callBy, user?._id]);


    const remoteParticipant = useMemo(() => {
        if (!call || !user?._id) {
            return null;
        }
        return call.participants?.find(
            (participant) => participant.status === "joined" && participant.userId?._id !== user._id
        );
    }, [call, user]);

    const getRemoteMediaState = (participantUserId?: string) => {
        const defaultState = {
            micOn: true,
            cameraOn: call?.type === "video" ? isRemoteVideoAvailable : true,
        };

        if (!participantUserId) {
            return defaultState;
        }
        return remoteMediaStateMap[participantUserId] ?? defaultState;
    };

    const sendCallSummaryMessage = (currentCall: Call) => sendCallSummaryMessageUtil(currentCall, {
        user,
        conversations,
        sentCallIds: sentCallMessageRef,
        sendState: callMessageSendStateRef,
        sendGroupMessage,
        sendPrivateMessage,
    });

    const sendMediaState = (nextMic: boolean, nextCamera: boolean) => {
        if (!socket || !call?.roomId) {
            return;
        }
        socket.emit("call:media", {
            roomId: call.roomId,
            micOn: nextMic,
            cameraOn: nextCamera,
        });
    };

    const setupPeerConnection = () => {
        if (peerConnectionRef.current) {
            return peerConnectionRef.current;
        }

        const pc = new RTCPeerConnection({
            iceServers: getIceServers(),
        });

        pc.onconnectionstatechange = () => setConnectionState(pc.connectionState);
        pc.ontrack = (event) => {
            const streamFromEvent = event.streams[0];
            let stream = streamFromEvent ?? remoteStreamRef.current;

            if (!stream) {
                stream = new MediaStream();
            }

            if (!streamFromEvent && event.track) {
                stream.addTrack(event.track);
            }

            remoteStreamRef.current = stream;
            updateRemoteVideoAvailability(stream);
            updateRemoteVideoElement(stream);

            stream.getVideoTracks().forEach((track) => {
                track.onmute = () => {
                    updateRemoteVideoAvailability(stream);
                    updateRemoteVideoElement(stream);
                };
                track.onunmute = () => {
                    updateRemoteVideoAvailability(stream);
                    updateRemoteVideoElement(stream);
                };
                track.onended = () => {
                    updateRemoteVideoAvailability(stream);
                    updateRemoteVideoElement(stream);
                };
            });

            if (remoteAudioRef.current) {
                remoteAudioRef.current.srcObject = stream;
                void remoteAudioRef.current.play().catch(() => {
                    // Một số trình duyệt có thể chặn autoplay audio tạm thời.
                });
            }
            startAudioLevelMonitor(stream, setIsRemoteSpeaking, remoteAudioContextRef, remoteRafRef);
        };

        pc.onicecandidate = (event) => {
            if (event.candidate && call?.roomId) {
                socket?.emit("call:signal", {
                    roomId: call.roomId,
                    type: "ice",
                    data: event.candidate,
                });
            }
        };

        peerConnectionRef.current = pc;
        return pc;
    };

    const flushPendingIceCandidates = async (pc: RTCPeerConnection) => {
        if (pendingIceCandidatesRef.current.length === 0) {
            return;
        }

        const queued = [...pendingIceCandidatesRef.current];
        pendingIceCandidatesRef.current = [];

        for (const candidate of queued) {
            try {
                await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (err) {
                logger.error("Không thể áp dụng queued ICE candidate", err);
            }
        }
    };

    const acquireLocalStream = async () => {
        const generation = mediaGenerationRef.current;
        let stream: MediaStream | null = null;

        if (type === "video") {
            try {
                stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
            } catch (err) {
                logger.warn("Không thể truy cập camera, fallback sang audio-only", err);
                try {
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                    setInfoMessage("Không thể truy cập camera. Đã tham gia với camera đang tắt.");
                } catch (fallbackErr) {
                    logger.warn("Không thể truy cập audio sau khi fallback", fallbackErr);
                    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
                    setInfoMessage("Không thể truy cập micro. Đã tham gia với micro đang tắt.");
                }
            }
        } else {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        }

        // Quyền thiết bị có thể trả về sau khi cuộc gọi đã bị đóng hoặc effect đổi phiên.
        if (generation !== mediaGenerationRef.current) {
            stream.getTracks().forEach((track) => track.stop());
            throw new Error("Cuộc gọi đã đóng trong khi chờ thiết bị.");
        }
        localStreamRef.current = stream;
        syncLocalMediaState(stream);

        startAudioLevelMonitor(stream, setIsLocalSpeaking, localAudioContextRef, localRafRef);

        if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
        }

        const pc = setupPeerConnection();
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        return stream;
    };

    const attachLocalStream = async () => {
        if (localStreamRef.current) return localStreamRef.current;
        if (mediaRequestRef.current) return mediaRequestRef.current;
        const request = acquireLocalStream();
        mediaRequestRef.current = request;
        try {
            return await request;
        } finally {
            if (mediaRequestRef.current === request) mediaRequestRef.current = null;
        }
    };

    const ensureTrack = async (kind: "audio" | "video") => {
        const sender = getSenderByKind(kind);
        const existingTrack = sender?.track;

        if (existingTrack && existingTrack.readyState !== "ended") {
            return existingTrack;
        }

        const constraints: MediaStreamConstraints = {
            audio: kind === "audio",
            video: kind === "video",
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        const track = kind === "audio" ? stream.getAudioTracks()[0] : stream.getVideoTracks()[0];

        if (!track) {
            return null;
        }

        if (sender) {
            await sender.replaceTrack(track);
        } else {
            setupPeerConnection().addTrack(track, stream);
        }

        if (!localStreamRef.current) {
            localStreamRef.current = new MediaStream();
        }

        localStreamRef.current
            .getTracks()
            .filter((existing) => existing.kind === kind)
            .forEach((existing) => localStreamRef.current?.removeTrack(existing));

        localStreamRef.current.addTrack(track);

        if (kind === "video") {
            updateLocalVideoElement();
        }

        return track;
    };

    const toggleMic = async () => {
        const next = !isMicOn;
        try {
            if (next) {
                await ensureTrack("audio");
            }
            setIsMicOn(next);
            setTrackEnabled("audio", next);
            sendMediaState(next, isCameraOn);
        } catch (err) {
            logger.error("Không thể bật micro", err);
            setInfoMessage("Không thể bật micro. Vui lòng kiểm tra quyền thiết bị.");
        }
    };

    const toggleCamera = async () => {
        const next = !isCameraOn;
        try {
            if (next) {
                await ensureTrack("video");
            }
            setIsCameraOn(next);
            setTrackEnabled("video", next);
            updateLocalVideoElement();
            sendMediaState(isMicOn, next);
        } catch (err) {
            logger.error("Không thể bật camera", err);
            setIsCameraOn(false);
            setTrackEnabled("video", false);
            updateLocalVideoElement();
            sendMediaState(isMicOn, false);
            setInfoMessage("Không thể bật camera. Đang ở chế độ camera tắt.");
        }
    };

    useEffect(() => {
        if (call?.status === "ended") {
            setError(null);
            cleanupMedia();
        }
    // cleanupMedia là wrapper mỏng quanh các ref ổn định: đưa vào deps sẽ dọn media mỗi render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [call?.status]);

    useEffect(() => {
        setRemoteMediaStateMap({});
        setIsRemoteVideoAvailable(false);
        isMakingOfferRef.current = false;
    }, [call?._id]);

    useEffect(() => {
        updateLocalVideoElement();
    }, [isCameraOn]);

    useEffect(() => {
        const remoteId = remoteParticipant?.userId?._id;
        if (!remoteId) {
            return;
        }

        const remoteState = getRemoteMediaState(remoteId);
        if (remoteState.cameraOn === false) {
            return;
        }

        updateRemoteVideoElement(remoteStreamRef.current);
    // getRemoteMediaState chỉ đọc state từ render hiện tại; đưa vào deps sẽ
    // làm effect chạy lại mỗi render vì hàm được tạo mới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [remoteParticipant?.userId?._id, remoteMediaStateMap, isRemoteVideoAvailable]);

    useEffect(() => {
        let isMounted = true;

        const initCall = async () => {
            try {
                setLoading(true);
                setError(null);

                if (callIdParam) {
                    if (direction === "incoming" && autoJoin) {
                        const joined = await callService.joinCall(callIdParam);
                        if (isMounted) {
                            setCall(joined.call);
                        }
                    } else {
                        const res = await callService.getCallDetail(callIdParam);
                        if (isMounted) {
                            setCall(res.call);
                        }
                    }
                    return;
                }

                if (!conversationId || !type) {
                    throw new Error("Thiếu conversationId hoặc type");
                }

                if (direction === "incoming") {
                    return;
                }

                const res = await callService.startCall(conversationId, type);
                if (isMounted) {
                    setCall(res.call);
                }
            } catch (err) {
                logger.error("Không thể khởi tạo cuộc gọi", err);
                if (isMounted) {
                    setError("Không thể khởi tạo cuộc gọi. Vui lòng thử lại.");
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        void initCall();

        return () => {
            isMounted = false;
        };
    }, [callIdParam, conversationId, direction, type, autoJoin]);

    useCallSignaling({
        call,
        direction,
        socket,
        type,
        isMakingOfferRef,
        pendingIceCandidatesRef,
        attachLocalStream,
        setupPeerConnection,
        flushPendingIceCandidates,
        sendMediaState,
        syncLocalMediaState,
        cleanupMedia,
        sendCallSummaryMessage,
        setCall,
        setError,
        setInfoMessage,
        setRemoteMediaStateMap,
    });

    const handleEndCall = async () => {
        if (!call?._id) {
            window.close();
            return;
        }

        try {
            if (isCallOwner) {
                const result = await callService.endCall(call._id);
                setCall(result.call);
                await sendCallSummaryMessage(result.call);
            } else {
                const result = await callService.leaveCall(call._id);
                setCall(result.call);
            }
            cleanupMedia();
            window.close();
        } catch (err) {
            logger.error("Không thể rời/kết thúc cuộc gọi", err);
            setError("Không thể kết thúc cuộc gọi. Vui lòng thử lại.");
        }
    };

    const handleAcceptCall = async () => {
        if (!callIdParam) {
            return;
        }

        try {
            const res = await callService.joinCall(callIdParam);
            setCall(res.call);
        } catch (err) {
            logger.error("Không thể tham gia cuộc gọi", err);
            setError("Không thể tham gia cuộc gọi. Vui lòng thử lại.");
        }
    };

    const handleRejectCall = async () => {
        if (!callIdParam) {
            window.close();
            return;
        }

        try {
            await callService.rejectCall(callIdParam);
        } catch (err) {
            logger.error("Không thể từ chối cuộc gọi", err);
        } finally {
            window.close();
        }
    };

    return {
        type, direction, call, loading, error, infoMessage, connectionState,
        isMicOn, isCameraOn, isLocalSpeaking, isRemoteSpeaking,
        localVideoRef, remoteVideoRef, remoteAudioRef,
        user, localAvatar, isCallOwner, remoteParticipant, title,
        handleEndCall, handleAcceptCall, handleRejectCall,
        toggleMic, toggleCamera, handleRemoteVideoLoaded, getRemoteMediaState,
    };
};
