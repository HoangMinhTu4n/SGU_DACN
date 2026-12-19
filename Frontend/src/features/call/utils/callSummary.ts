import type { RefObject } from "react";
import { logger } from "@/shared/lib/logger";
import type { Call } from "@/shared/types/call";
import type { Conversation } from "@/shared/types/chat";
import type { ChatState } from "@/shared/types/store";
import type { User } from "@/shared/types/user";
import { useChatStore } from "@/features/chat/store/useChatStore";

type SendPrivateMessage = ChatState["sendPrivateMessage"];
type SendGroupMessage = ChatState["sendGroupMessage"];
type SendState = RefObject<Record<string, "sending" | "sent">>;

export interface CallSummaryDeps {
    user: User | null;
    conversations: Conversation[];
    sentCallIds: RefObject<Set<string>>;
    sendState: SendState;
    sendGroupMessage: SendGroupMessage;
    sendPrivateMessage: SendPrivateMessage;
}

const resolveConversationType = (conversations: Conversation[], currentCall: Call) => {
    const convo = conversations.find((c) => c._id === currentCall.ConversationId);
    if (convo?.type) return convo.type;
    return (currentCall.participants?.length ?? 0) > 2 ? "group" : "private";
};

/** Chỉ gửi summary cho owner của cuộc gọi, đúng 1 lần. */
export const sendCallSummaryMessage = async (currentCall: Call, deps: CallSummaryDeps) => {
    const { user, conversations, sentCallIds, sendState, sendGroupMessage, sendPrivateMessage } = deps;
    if (!user?._id || currentCall.callBy?.toString() !== user._id.toString()) return;
    if (
        sendState.current[currentCall._id] ||
        sentCallIds.current.has(currentCall._id)
    ) return;

    sendState.current[currentCall._id] = "sending";

    const hasJoinedOther = (currentCall.participants ?? []).some((participant) => {
        if (participant.userId?._id === currentCall.callBy) return false;
        return Boolean(participant.joinedAt)
            || participant.status === "joined"
            || participant.status === "left";
    });

    const statusLabel = hasJoinedOther ? "đã kết thúc" : "bị lỡ";
    const messageContent = currentCall.type === "video"
        ? `Cuộc gọi video ${statusLabel}`
        : `Cuộc gọi audio ${statusLabel}`;

    try {
        let sentMessage;
        if (resolveConversationType(conversations, currentCall) === "group") {
            sentMessage = await sendGroupMessage(currentCall.ConversationId, messageContent, currentCall.type);
        } else {
            const receiver = currentCall.participants?.find(
                (participant) => participant.userId?._id !== currentCall.callBy,
            );
            if (receiver?.userId?._id) {
                sentMessage = await sendPrivateMessage(
                    receiver.userId._id,
                    messageContent,
                    currentCall.type,
                    currentCall.ConversationId,
                );
            }
        }

        if (sentMessage?._id) {
            useChatStore.getState().markCallMessage(sentMessage._id);
        }
        sentCallIds.current.add(currentCall._id);
        sendState.current[currentCall._id] = "sent";
    } catch (error) {
        logger.error("Không thể gửi tin nhắn cuộc gọi", error);
        delete sendState.current[currentCall._id];
    }
};
