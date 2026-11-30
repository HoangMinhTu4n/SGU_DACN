import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { callService } from "@/services/callService";
import type { Call } from "@/types/call";
import { Button } from "@/components/ui/button";
import { PhoneOff, Video, Phone, PhoneIncoming, PhoneCall, Mic, MicOff, VideoOff } from "lucide-react";
import { useSocketStore } from "@/stores/useSocketStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { useChatStore } from "@/stores/useChatStore";
import { UserAvatar } from "@/components/chat/UserAvatar";

const defaultStatusText: Record<Call["status"], string> = {
    initiated: "Đang khởi tạo",
    ringing: "Đang đổ chuông",
    ongoing: "Đang diễn ra",
    ended: "Đã kết thúc",
};

const getIceServers = (): RTCIceServer[] => {
    const servers: RTCIceServer[] = [
        {
            urls: [
                "stun:stun.l.google.com:19302",
                "stun:stun1.l.google.com:19302",
            ],
        },
    ];

    const turnUrlsRaw = import.meta.env.VITE_TURN_URL as string | undefined;
    const turnUsername = import.meta.env.VITE_TURN_USERNAME as string | undefined;
    const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL as string | undefined;

    if (turnUrlsRaw && turnUsername && turnCredential) {
        const turnUrls = turnUrlsRaw
            .split(",")
            .map((url) => url.trim())
            .filter(Boolean);

        if (turnUrls.length > 0) {
            // 🔥 QUAN TRỌNG: push từng URL riêng (ổn định hơn)
            turnUrls.forEach((url) => {
                servers.push({
                    urls: url,
                    username: turnUsername,
                    credential: turnCredential,
                });
            });
        }
    }

    return servers;
};

export const CallWindowPage = () => {
    const [searchParams] = useSearchParams();
    const [call, setCall] = useState<Call | null>(null);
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

    const startAudioLevelMonitor = (
        stream: MediaStream | null,
        setSpeaking: (speaking: boolean) => void,
        audioContextRef: React.MutableRefObject<AudioContext | null>,
        rafRef: React.MutableRefObject<number | null>
    ) => {
        if (!stream || stream.getAudioTracks().length === 0) {
            setSpeaking(false);
            return;
        }

        audioContextRef.current?.close();
        if (rafRef.current) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }

        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;

        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 512;

        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
            analyser.getByteTimeDomainData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i += 1) {
                const val = (dataArray[i] - 128) / 128;
                sum += val * val;
            }
            const rms = Math.sqrt(sum / dataArray.length);
            setSpeaking(rms > 0.03);
            rafRef.current = requestAnimationFrame(tick);
        };

        tick();
    };

    const updateRemoteVideoAvailability = (stream: MediaStream | null) => {
        if (!stream) {
            setIsRemoteVideoAvailable(false);
            return;
        }

        const hasVisibleVideo = stream.getVideoTracks().some(
            (track) => track.readyState !== "ended" && track.enabled
        );

        setIsRemoteVideoAvailable(hasVisibleVideo);
    };

    const updateRemoteVideoElement = (stream: MediaStream | null) => {
        if (!remoteVideoRef.current) {
            return;
        }

        if (!stream) {
            remoteVideoRef.current.srcObject = null;
            setIsRemoteVideoAvailable(false);
            return;
        }

        const activeVideoTracks = stream
            .getVideoTracks()
            .filter((track) => track.readyState !== "ended" && track.enabled);

        if (activeVideoTracks.length === 0) {
            remoteVideoRef.current.srcObject = null;
            setIsRemoteVideoAvailable(false);
            return;
        }

        remoteVideoRef.current.srcObject = stream;
        void remoteVideoRef.current.play().catch(() => {
            // Một số trình duyệt có thể trì hoãn autoplay video.
        });
        setIsRemoteVideoAvailable(true);
    };

    const handleRemoteVideoLoaded = () => {
        if (!remoteVideoRef.current) {
            return;
        }
        void remoteVideoRef.current.play().catch(() => {
            // Autoplay có thể cần user gesture trên một số trình duyệt.
        });
    };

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

    const syncLocalMediaState = (stream: MediaStream | null) => {
        const hasEnabledAudio = Boolean(
            stream?.getAudioTracks().some((track) => track.readyState !== "ended" && track.enabled)
        );
        const hasEnabledVideo = Boolean(
            stream?.getVideoTracks().some((track) => track.readyState !== "ended" && track.enabled)
        );

        setIsMicOn(hasEnabledAudio);
        setIsCameraOn(hasEnabledVideo);

        return {
            micOn: hasEnabledAudio,
            cameraOn: hasEnabledVideo,
        };
    };

    const resolveConversationType = (conversationId: string) => {
        const convo = conversations.find((c) => c._id === conversationId);
        if (convo?.type) {
            return convo.type;
        }

        if ((call?.participants?.length ?? 0) > 2) {
            return "group";
        }

        return "private";
    };

    const sendCallSummaryMessage = async (currentCall: Call) => {
        if (!user?._id || currentCall.callBy?.toString() !== user._id.toString()) {
            return;
        }

        const currentSendState = callMessageSendStateRef.current[currentCall._id];
        if (currentSendState === "sending" || currentSendState === "sent" || sentCallMessageRef.current.has(currentCall._id)) {
            return;
        }

        callMessageSendStateRef.current[currentCall._id] = "sending";

        const hasJoinedOther = (currentCall.participants ?? []).some((participant) => {
            if (participant.userId?._id === currentCall.callBy) {
                return false;
            }

            return Boolean(participant.joinedAt)
                || participant.status === "joined"
                || participant.status === "left";
        });

        const statusLabel = hasJoinedOther ? "đã kết thúc" : "bị lỡ";
        const messageContent = currentCall.type === "video"
            ? `Cuộc gọi video ${statusLabel}`
            : `Cuộc gọi audio ${statusLabel}`;

        const conversationType = resolveConversationType(currentCall.ConversationId);

        try {
            if (conversationType === "group") {
                await sendGroupMessage(currentCall.ConversationId, messageContent, currentCall.type);
            } else {
                const receiver = currentCall.participants?.find(
                    (participant) => participant.userId?._id !== currentCall.callBy
                );
                if (receiver?.userId?._id) {
                    await sendPrivateMessage(
                        receiver.userId._id,
                        messageContent,
                        currentCall.type,
                        currentCall.ConversationId,
                    );
                }
            }
            sentCallMessageRef.current.add(currentCall._id);
            callMessageSendStateRef.current[currentCall._id] = "sent";
        } catch (error) {
            console.error("Không thể gửi tin nhắn cuộc gọi", error);
            delete callMessageSendStateRef.current[currentCall._id];
        }
    };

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
                console.error("Không thể áp dụng queued ICE candidate", err);
            }
        }
    };

    const attachLocalStream = async () => {
        if (localStreamRef.current) {
            return localStreamRef.current;
        }

        let stream: MediaStream | null = null;

        if (type === "video") {
            try {
                stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
            } catch (err) {
                console.warn("Không thể truy cập camera, fallback sang audio-only", err);
                try {
                    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
                    setInfoMessage("Không thể truy cập camera. Đã tham gia với camera đang tắt.");
                } catch (fallbackErr) {
                    console.warn("Không thể truy cập audio sau khi fallback", fallbackErr);
                    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
                    setInfoMessage("Không thể truy cập micro. Đã tham gia với micro đang tắt.");
                }
            }
        } else {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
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

    const cleanupMedia = () => {
        peerConnectionRef.current?.close();
        peerConnectionRef.current = null;
        pendingIceCandidatesRef.current = [];
        setIsRemoteVideoAvailable(false);

        localStreamRef.current?.getTracks().forEach((track) => track.stop());
        localStreamRef.current = null;

        remoteStreamRef.current?.getTracks().forEach((track) => track.stop());
        remoteStreamRef.current = null;

        if (localRafRef.current) {
            cancelAnimationFrame(localRafRef.current);
            localRafRef.current = null;
        }
        if (remoteRafRef.current) {
            cancelAnimationFrame(remoteRafRef.current);
            remoteRafRef.current = null;
        }
        localAudioContextRef.current?.close();
        localAudioContextRef.current = null;
        remoteAudioContextRef.current?.close();
        remoteAudioContextRef.current = null;
    };

    const setTrackEnabled = (kind: "audio" | "video", enabled: boolean) => {
        const stream = localStreamRef.current;
        if (!stream) {
            return;
        }
        stream.getTracks().forEach((track) => {
            if (track.kind === kind) {
                track.enabled = enabled;
            }
        });
    };

    const updateLocalVideoElement = () => {
        if (!localVideoRef.current) {
            return;
        }
        const stream = localStreamRef.current;
        if (!stream) {
            localVideoRef.current.srcObject = null;
            return;
        }
        const activeVideoTracks = stream
            .getVideoTracks()
            .filter((track) => track.readyState !== "ended" && track.enabled);

        if (activeVideoTracks.length === 0) {
            localVideoRef.current.srcObject = null;
            return;
        }

        localVideoRef.current.srcObject = new MediaStream(activeVideoTracks);
        void localVideoRef.current.play().catch(() => {
            // Một số trình duyệt có thể trì hoãn autoplay video local.
        });
    };

    const getSenderByKind = (kind: "audio" | "video") => {
        const pc = peerConnectionRef.current;
        if (!pc) {
            return null;
        }
        return pc.getSenders().find((sender) => sender.track?.kind === kind) ?? null;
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
            console.error("Không thể bật micro", err);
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
            console.error("Không thể bật camera", err);
            setIsCameraOn(false);
            setTrackEnabled("video", false);
            updateLocalVideoElement();
            sendMediaState(isMicOn, false);
            setInfoMessage("Không thể bật camera. Đang ở chế độ camera tắt.");
        }
    };

    useEffect(() => {
        if (call?.status === "ended") {
            cleanupMedia();
        }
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
    }, [remoteParticipant?.userId?._id, remoteMediaStateMap]);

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
                console.error("Không thể khởi tạo cuộc gọi", err);
                if (isMounted) {
                    setError("Không thể khởi tạo cuộc gọi. Vui lòng thử lại.");
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        initCall();

        return () => {
            isMounted = false;
        };
    }, [callIdParam, conversationId, direction, type, autoJoin]);

    useEffect(() => {
        if (!call?.roomId || !socket) {
            return;
        }

        let isActive = true;

        const initMedia = async () => {
            try {
                const stream = await attachLocalStream();
                if (!isActive) {
                    return;
                }
                socket.emit("call:join-room", call.roomId);
                socket.emit("call:signal", {
                    roomId: call.roomId,
                    type: "ready",
                });
                const localState = syncLocalMediaState(stream);
                sendMediaState(localState.micOn, localState.cameraOn);
            } catch (err) {
                console.error("Không thể truy cập thiết bị media", err);
                setError("Không thể truy cập micro/camera.");
            }
        };

        const maybeCreateOffer = async (forceResendCurrentOffer = false) => {
            if (!socket || !call?.roomId || direction !== "outgoing") {
                return;
            }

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

            if (isMakingOfferRef.current) {
                return;
            }

            if (pc.signalingState !== "stable") {
                return;
            }

            if (pc.remoteDescription) {
                return;
            }

            try {
                isMakingOfferRef.current = true;
                await attachLocalStream();
                const offer = await pc.createOffer();
                if (pc.signalingState !== "stable") {
                    return;
                }
                await pc.setLocalDescription(offer);
                socket.emit("call:signal", {
                    roomId: call.roomId,
                    type: "offer",
                    data: offer,
                });
            } catch (err) {
                console.error("Không thể tạo/gửi offer", err);
                isMakingOfferRef.current = false;
            }
        };

        initMedia();

        type SignalPayload = {
            roomId?: string;
            type: string;
            data?: RTCSessionDescriptionInit | RTCIceCandidateInit | null;
            fromUserId?: string;
        };

        const handleSignal = async (payload: SignalPayload) => {
            if (!payload || payload.roomId !== call.roomId) {
                return;
            }

            const currentUserId = useAuthStore.getState().user?._id;
            if (payload.fromUserId && currentUserId && payload.fromUserId === currentUserId) {
                return;
            }

            const pc = setupPeerConnection();

            if (payload.type === "ready") {
                await maybeCreateOffer();
                return;
            }

            if (payload.type === "offer") {
                await pc.setRemoteDescription(
                    new RTCSessionDescription(payload.data as RTCSessionDescriptionInit),
                );
                await flushPendingIceCandidates(pc);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                socket.emit("call:signal", {
                    roomId: call.roomId,
                    type: "answer",
                    data: answer,
                });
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
                    await pc.addIceCandidate(
                        new RTCIceCandidate(payload.data as RTCIceCandidateInit),
                    );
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
            if (!payload || payload.roomId !== call.roomId) {
                return;
            }
            if (payload.userId === user?._id) {
                return;
            }

            if (!payload.userId) {
                return;
            }

            setRemoteMediaStateMap((prev) => ({
                ...prev,
                [payload.userId!]: {
                    micOn: payload.micOn ?? prev[payload.userId!]?.micOn ?? true,
                    cameraOn:
                        payload.cameraOn
                        ?? prev[payload.userId!]?.cameraOn
                        ?? (call.type === "video" ? true : true),
                },
            }));
        };

        const handleJoined = async ({ callId }: { callId: string }) => {
            if (callId !== call._id) {
                return;
            }
            try {
                const res = await callService.getCallDetail(callId);
                setCall(res.call);
                setInfoMessage(null);
                await maybeCreateOffer();
            } catch (err) {
                console.error("Không thể cập nhật trạng thái cuộc gọi", err);
            }
        };

        const handleRejected = async ({ callId }: { callId: string }) => {
            if (callId !== call._id) {
                return;
            }
            try {
                const res = await callService.getCallDetail(callId);
                setCall(res.call);
            } catch (err) {
                console.error("Không thể cập nhật trạng thái từ chối", err);
            } finally {
                setInfoMessage("Cuộc gọi đã bị từ chối.");
            }
        };

        const handleEnded = async (payload: { _id?: string }) => {
            if (payload?._id !== call._id) {
                return;
            }
            try {
                const res = await callService.getCallDetail(call._id);
                setCall(res.call);
                await sendCallSummaryMessage(res.call);
            } catch (err) {
                console.error("Không thể cập nhật trạng thái kết thúc", err);
            } finally {
                setInfoMessage("Cuộc gọi đã kết thúc.");
            }
        };

        const handleLeft = async ({ callId }: { callId: string }) => {
            if (callId !== call._id) {
                return;
            }
            try {
                const res = await callService.getCallDetail(callId);
                setCall(res.call);
            } catch (err) {
                console.error("Không thể cập nhật trạng thái rời cuộc gọi", err);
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
    }, [call?.roomId, direction, socket, type]);

    const handleEndCall = async () => {
        if (!call?._id) {
            window.close();
            return;
        }

        try {
            if (isCallOwner) {
                await callService.endCall(call._id);
                await sendCallSummaryMessage(call);
            } else {
                await callService.leaveCall(call._id);
            }
        } catch (err) {
            console.error("Không thể rời/kết thúc cuộc gọi", err);
        } finally {
            window.close();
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
            console.error("Không thể tham gia cuộc gọi", err);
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
            console.error("Không thể từ chối cuộc gọi", err);
        } finally {
            window.close();
        }
    };

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col">
            <header className="px-6 py-4 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                    {type === "video" ? (
                        <Video className="size-5 text-primary" />
                    ) : (
                        <Phone className="size-5 text-primary" />
                    )}
                    <div>
                        <h1 className="text-lg font-semibold">{title}</h1>
                        <p className="text-xs text-muted-foreground">Cửa sổ cuộc gọi riêng</p>
                    </div>
                </div>
                {direction === "incoming" && !call?._id ? (
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={handleRejectCall}>
                            <PhoneIncoming className="size-4" />
                            Từ chối
                        </Button>
                        <Button variant="default" size="sm" onClick={handleAcceptCall}>
                            <PhoneCall className="size-4" />
                            Nhận cuộc gọi
                        </Button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label="Toggle microphone"
                            onClick={toggleMic}
                        >
                            {isMicOn ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                        </Button>
                        {type === "video" ? (
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Toggle camera"
                                onClick={toggleCamera}
                            >
                                {isCameraOn ? <Video className="size-4" /> : <VideoOff className="size-4" />}
                            </Button>
                        ) : null}
                        <Button variant="destructive" size="sm" onClick={handleEndCall}>
                            <PhoneOff className="size-4" />
                            {isCallOwner ? "Kết thúc" : "Rời cuộc gọi"}
                        </Button>
                    </div>
                )}
            </header>

            <main className="flex-1 flex items-center justify-center">
                <audio ref={remoteAudioRef} autoPlay />
                {loading ? (
                    <div className="text-sm text-muted-foreground">
                        {direction === "incoming" ? "Đang chuẩn bị cuộc gọi..." : "Đang tạo cuộc gọi..."}
                    </div>
                ) : error ? (
                    <div className="text-sm text-destructive">{error}</div>
                ) : call ? (
                    <div className="w-full h-full flex flex-col gap-4 p-6">
                        {call.type === "video" ? (
                            <div
                                className={
                                    call.participants?.filter((participant) => participant.status === "joined").length &&
                                    call.participants.filter((participant) => participant.status === "joined").length > 1
                                        ? "grid flex-1 grid-cols-2 gap-4"
                                        : "flex flex-1"
                                }
                            >
                                <div className="relative flex-1 rounded-xl border border-border bg-muted/20 flex items-center justify-center overflow-hidden">
                                    {isCameraOn ? (
                                        <video
                                            ref={localVideoRef}
                                            autoPlay
                                            muted
                                            playsInline
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <>
                                            <div
                                                className="absolute inset-0 bg-center bg-cover blur-2xl scale-110"
                                                style={{
                                                    backgroundImage: localAvatar.avatarUrl
                                                        ? `url(${localAvatar.avatarUrl})`
                                                        : undefined,
                                                }}
                                            />
                                            <div className="relative z-10">
                                                <div className="relative">
                                                    {isLocalSpeaking && isMicOn ? (
                                                        <span className="absolute inset-0 rounded-full animate-ping bg-primary/30" />
                                                    ) : null}
                                                    <UserAvatar
                                                        type="profile"
                                                        name={localAvatar.name}
                                                        avatarUrl={localAvatar.avatarUrl}
                                                    />
                                                </div>
                                            </div>
                                        </>
                                    )}
                                    {!isMicOn ? (
                                        <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-background/80 px-2 py-1 text-xs text-muted-foreground">
                                            <MicOff className="size-4" />
                                            <span>Mic tắt</span>
                                        </div>
                                    ) : null}
                                </div>
                                {call.participants?.filter((participant) => participant.status === "joined").length &&
                                call.participants.filter((participant) => participant.status === "joined").length > 1 ? (
                                    <div className="relative flex-1 rounded-xl border border-border bg-muted/20 flex items-center justify-center overflow-hidden">
                                        {getRemoteMediaState(remoteParticipant?.userId?._id).cameraOn === false ? (
                                            <>
                                                <div
                                                    className="absolute inset-0 bg-center bg-cover blur-2xl scale-110"
                                                    style={{
                                                        backgroundImage: remoteParticipant?.userId?.avatarUrl
                                                            ? `url(${remoteParticipant.userId.avatarUrl})`
                                                            : undefined,
                                                    }}
                                                />
                                                <div className="relative z-10 flex flex-col items-center gap-2">
                                                    <div className="relative">
                                                        {isRemoteSpeaking && getRemoteMediaState(remoteParticipant?.userId?._id).micOn !== false ? (
                                                            <span className="absolute inset-0 rounded-full animate-ping bg-primary/30" />
                                                        ) : null}
                                                        <UserAvatar
                                                            type="profile"
                                                            name={remoteParticipant?.userId?.displayName ?? "JoyChat"}
                                                            avatarUrl={remoteParticipant?.userId?.avatarUrl ?? undefined}
                                                        />
                                                    </div>
                                                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                        <VideoOff className="size-4" />
                                                        <span>Camera tắt</span>
                                                    </div>
                                                </div>
                                            </>
                                        ) : (
                                            <video
                                                ref={remoteVideoRef}
                                                autoPlay
                                                playsInline
                                                muted
                                                onLoadedMetadata={handleRemoteVideoLoaded}
                                                className="h-full w-full object-cover"
                                            />
                                        )}
                                        {getRemoteMediaState(remoteParticipant?.userId?._id).micOn === false ? (
                                            <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-background/80 px-2 py-1 text-xs text-muted-foreground">
                                                <MicOff className="size-4" />
                                                <span>Mic tắt</span>
                                            </div>
                                        ) : null}
                                    </div>
                                ) : null}
                            </div>
                        ) : (
                            <div className="flex flex-1 items-center justify-center">
                                <div className="flex items-center gap-6">
                                    {(call.participants ?? [])
                                        .filter((participant) => participant.status === "joined")
                                        .slice(0, 2)
                                        .map((participant) => (
                                            <div key={participant._id} className="relative">
                                                {participant.userId?._id === user?._id
                                                    ? isLocalSpeaking && isMicOn
                                                        ? (
                                                            <span className="absolute inset-0 rounded-full animate-ping bg-primary/30" />
                                                        )
                                                        : null
                                                    : isRemoteSpeaking && getRemoteMediaState(participant.userId?._id).micOn !== false
                                                        ? (
                                                            <span className="absolute inset-0 rounded-full animate-ping bg-primary/30" />
                                                        )
                                                        : null}
                                                <UserAvatar
                                                    type="profile"
                                                    name={participant.userId?.displayName ?? "JoyChat"}
                                                    avatarUrl={participant.userId?.avatarUrl ?? undefined}
                                                />
                                                {(participant.userId?._id === user?._id ? !isMicOn : getRemoteMediaState(participant.userId?._id).micOn === false) ? (
                                                    <div className="absolute -bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-background/80 px-2 py-1 text-xs text-muted-foreground">
                                                        <MicOff className="size-3" />
                                                        <span>Mic tắt</span>
                                                    </div>
                                                ) : null}
                                            </div>
                                        ))}
                                    {call.participants?.filter((participant) => participant.status === "joined").length === 0 ? (
                                        <UserAvatar
                                            type="profile"
                                            name={
                                                call.participants?.find((participant) => participant.userId?._id === call.callBy)?.userId
                                                    ?.displayName ?? "JoyChat"
                                            }
                                            avatarUrl={
                                                call.participants?.find((participant) => participant.userId?._id === call.callBy)?.userId
                                                    ?.avatarUrl ?? undefined
                                            }
                                        />
                                    ) : null}
                                </div>
                            </div>
                        )}
                        <div className="text-center space-y-1">
                            <p className="text-sm text-muted-foreground">
                                Trạng thái: {defaultStatusText[call.status]}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Phòng: {call.roomId}
                            </p>
                            {infoMessage ? (
                                <p className="text-xs text-primary">{infoMessage}</p>
                            ) : null}
                        </div>
                    </div>
                ) : direction === "incoming" ? (
                    <div className="text-sm text-muted-foreground">Cuộc gọi đang đến...</div>
                ) : (
                    <div className="text-sm text-muted-foreground">Chưa có dữ liệu cuộc gọi.</div>
                )}
            </main>
        </div>
    );
};
