import type { RefObject } from "react";

export interface CallMediaRefs {
    peerConnection: RefObject<RTCPeerConnection | null>;
    localStream: RefObject<MediaStream | null>;
    remoteStream: RefObject<MediaStream | null>;
    localVideo: RefObject<HTMLVideoElement | null>;
    remoteVideo: RefObject<HTMLVideoElement | null>;
    remoteAudio: RefObject<HTMLAudioElement | null>;
    localAudioContext: RefObject<AudioContext | null>;
    remoteAudioContext: RefObject<AudioContext | null>;
    localRaf: RefObject<number | null>;
    remoteRaf: RefObject<number | null>;
    pendingIceCandidates: RefObject<RTCIceCandidateInit[]>;
}

export const startAudioLevelMonitor = (
    stream: MediaStream | null,
    setSpeaking: (speaking: boolean) => void,
    audioContextRef: RefObject<AudioContext | null>,
    rafRef: RefObject<number | null>,
) => {
    if (!stream || stream.getAudioTracks().length === 0) {
        setSpeaking(false);
        return;
    }

    void audioContextRef.current?.close();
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
        setSpeaking(Math.sqrt(sum / dataArray.length) > 0.03);
        rafRef.current = requestAnimationFrame(tick);
    };

    tick();
};

export const updateRemoteVideoAvailability = (
    stream: MediaStream | null,
    setAvailable: (available: boolean) => void,
) => {
    if (!stream) {
        setAvailable(false);
        return;
    }

    setAvailable(stream.getVideoTracks().some(
        (track) => track.readyState !== "ended" && track.enabled,
    ));
};

export const updateRemoteVideoElement = (
    stream: MediaStream | null,
    videoRef: RefObject<HTMLVideoElement | null>,
    setAvailable: (available: boolean) => void,
) => {
    if (!videoRef.current) return;

    if (!stream) {
        videoRef.current.srcObject = null;
        setAvailable(false);
        return;
    }

    const activeVideoTracks = stream
        .getVideoTracks()
        .filter((track) => track.readyState !== "ended" && track.enabled);

    if (activeVideoTracks.length === 0) {
        videoRef.current.srcObject = null;
        setAvailable(false);
        return;
    }

    videoRef.current.srcObject = stream;
    void videoRef.current.play().catch(() => {
        // Một số trình duyệt có thể trì hoãn autoplay video.
    });
    setAvailable(true);
};

export const handleRemoteVideoLoaded = (videoRef: RefObject<HTMLVideoElement | null>) => {
    if (!videoRef.current) return;
    void videoRef.current.play().catch(() => {
        // Autoplay có thể cần user gesture trên một số trình duyệt.
    });
};

export const syncLocalMediaState = (
    stream: MediaStream | null,
    setIsMicOn: (value: boolean) => void,
    setIsCameraOn: (value: boolean) => void,
) => {
    const micOn = Boolean(
        stream?.getAudioTracks().some((track) => track.readyState !== "ended" && track.enabled),
    );
    const cameraOn = Boolean(
        stream?.getVideoTracks().some((track) => track.readyState !== "ended" && track.enabled),
    );

    setIsMicOn(micOn);
    setIsCameraOn(cameraOn);

    return { micOn, cameraOn };
};

export const setTrackEnabled = (
    streamRef: RefObject<MediaStream | null>,
    kind: "audio" | "video",
    enabled: boolean,
) => {
    const stream = streamRef.current;
    if (!stream) return;
    stream.getTracks().forEach((track) => {
        if (track.kind === kind) track.enabled = enabled;
    });
};

export const updateLocalVideoElement = (
    streamRef: RefObject<MediaStream | null>,
    videoRef: RefObject<HTMLVideoElement | null>,
) => {
    if (!videoRef.current) return;

    const stream = streamRef.current;
    if (!stream) {
        videoRef.current.srcObject = null;
        return;
    }

    const activeVideoTracks = stream
        .getVideoTracks()
        .filter((track) => track.readyState !== "ended" && track.enabled);

    if (activeVideoTracks.length === 0) {
        videoRef.current.srcObject = null;
        return;
    }

    videoRef.current.srcObject = new MediaStream(activeVideoTracks);
    void videoRef.current.play().catch(() => {
        // Một số trình duyệt có thể trì hoãn autoplay video local.
    });
};

export const getSenderByKind = (
    pcRef: RefObject<RTCPeerConnection | null>,
    kind: "audio" | "video",
) => pcRef.current?.getSenders().find((sender) => sender.track?.kind === kind) ?? null;

export const cleanupMedia = (
    refs: CallMediaRefs,
    setRemoteVideoAvailable: (available: boolean) => void,
) => {
    refs.peerConnection.current?.close();
    refs.peerConnection.current = null;
    refs.pendingIceCandidates.current = [];
    setRemoteVideoAvailable(false);

    refs.localStream.current?.getTracks().forEach((track) => track.stop());
    refs.localStream.current = null;

    refs.remoteStream.current?.getTracks().forEach((track) => track.stop());
    refs.remoteStream.current = null;

    if (refs.localRaf.current) {
        cancelAnimationFrame(refs.localRaf.current);
        refs.localRaf.current = null;
    }
    if (refs.remoteRaf.current) {
        cancelAnimationFrame(refs.remoteRaf.current);
        refs.remoteRaf.current = null;
    }

    void refs.localAudioContext.current?.close();
    refs.localAudioContext.current = null;
    void refs.remoteAudioContext.current?.close();
    refs.remoteAudioContext.current = null;
};
