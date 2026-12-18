import { Button } from "@/shared/ui/button";
import { PhoneOff, Video, Phone, PhoneIncoming, PhoneCall, Mic, MicOff, VideoOff } from "lucide-react";
import { UserAvatar } from "@/features/chat/components/UserAvatar";
import { defaultStatusText, useCallSession } from "@/features/call/hooks/useCallSession";

export const CallWindowPage = () => {
    const {
        type, direction, call, loading, error, infoMessage, connectionState,
        isMicOn, isCameraOn, isLocalSpeaking, isRemoteSpeaking,
        localVideoRef, remoteVideoRef, remoteAudioRef,
        user, localAvatar, isCallOwner, remoteParticipant, title,
        handleEndCall, handleAcceptCall, handleRejectCall,
        toggleMic, toggleCamera, handleRemoteVideoLoaded, getRemoteMediaState,
    } = useCallSession();

    const ended = call?.status === "ended";
    const incoming = direction === "incoming" && call?.status === "ringing" && !isCallOwner;
    const statusText = call?.status === "ongoing"
        ? ({ new: "Đang kết nối", connecting: "Đang kết nối", connected: "Đã kết nối",
            disconnected: "Kết nối bị gián đoạn", failed: "Kết nối thất bại. Hãy kết thúc và gọi lại.",
            closed: "Đã ngắt kết nối" }[connectionState])
        : call ? defaultStatusText[call.status] : "Đang kết nối";

    return (
        <div className="h-dvh min-h-0 overflow-y-auto bg-background text-foreground flex flex-col">
            <header className="px-4 py-3 sm:px-6 sm:py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    {type === "video" ? (
                        <Video className="size-5 text-primary" />
                    ) : (
                        <Phone className="size-5 text-primary" />
                    )}
                    <div>
                        <h1 className="text-lg font-semibold">{title}</h1>
                        <p className="text-xs text-muted-foreground">{statusText}</p>
                    </div>
                </div>
                {ended ? <p role="status" className="text-sm text-muted-foreground">Cuộc gọi đã kết thúc</p> : incoming ? (
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => void handleRejectCall()}>
                            <PhoneIncoming className="size-4" />
                            Từ chối
                        </Button>
                        <Button variant="default" size="sm" onClick={() => void handleAcceptCall()}>
                            <PhoneCall className="size-4" />
                            Nhận cuộc gọi
                        </Button>
                    </div>
                ) : !loading && call ? (
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={isMicOn ? "Tắt micro" : "Bật micro"}
                            onClick={() => void toggleMic()}
                        >
                            {isMicOn ? <Mic className="size-4" /> : <MicOff className="size-4" />}
                        </Button>
                        {type === "video" ? (
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={isCameraOn ? "Tắt camera" : "Bật camera"}
                                onClick={() => void toggleCamera()}
                            >
                                {isCameraOn ? <Video className="size-4" /> : <VideoOff className="size-4" />}
                            </Button>
                        ) : null}
                        <Button variant="destructive" size="sm" onClick={() => void handleEndCall()}>
                            <PhoneOff className="size-4" />
                            {isCallOwner ? "Kết thúc" : "Rời cuộc gọi"}
                        </Button>
                    </div>
                ) : null}
            </header>

            <main className="flex-1 min-h-0 flex items-center justify-center">
                <audio ref={remoteAudioRef} autoPlay />
                {loading ? (
                    <div className="text-sm text-muted-foreground">
                        {direction === "incoming" ? "Đang chuẩn bị cuộc gọi..." : "Đang tạo cuộc gọi..."}
                    </div>
                ) : error ? (
                    <div role="alert" className="p-6 text-sm text-destructive">{error}</div>
                ) : ended ? (
                    <div className="p-6 text-center space-y-2">
                        <PhoneOff className="mx-auto size-10 text-muted-foreground" />
                        <p role="status">{infoMessage ?? "Cuộc gọi đã kết thúc."}</p>
                        <p className="text-sm text-muted-foreground">Bạn có thể đóng cửa sổ này và gọi lại từ hội thoại.</p>
                    </div>
                ) : call ? (
                    <div className="w-full h-full min-h-0 flex flex-col gap-3 p-3 sm:gap-4 sm:p-6">
                        {call.type === "video" ? (
                            <div
                                className={
                                    call.participants?.filter((participant) => participant.status === "joined").length &&
                                    call.participants.filter((participant) => participant.status === "joined").length > 1
                                        ? "grid flex-1 min-h-0 grid-cols-1 grid-rows-2 gap-3 sm:grid-cols-2 sm:grid-rows-1"
                                        : "flex flex-1"
                                }
                            >
                                <div className="relative min-h-0 min-w-0 flex-1 rounded-xl border border-border bg-muted/20 flex items-center justify-center overflow-hidden">
                                    {isCameraOn ? (
                                        <video
                                            aria-label="Video của bạn"
                                            ref={localVideoRef}
                                            autoPlay
                                            muted
                                            playsInline
                                            className="h-full w-full object-contain"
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
                                    <div className="relative min-h-0 min-w-0 flex-1 rounded-xl border border-border bg-muted/20 flex items-center justify-center overflow-hidden">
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
                                                aria-label="Video người tham gia"
                                                ref={remoteVideoRef}
                                                autoPlay
                                                playsInline
                                                muted
                                                onLoadedMetadata={handleRemoteVideoLoaded}
                                                className="h-full w-full object-contain"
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
                        <div role="status" aria-live="polite" className="shrink-0 text-center space-y-1">
                            <p className="text-sm text-muted-foreground">
                                Trạng thái: {statusText}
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
