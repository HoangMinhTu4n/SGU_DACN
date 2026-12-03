// Call service: trạng thái cuộc gọi + permission, không emit socket, không HTTP.
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import Participant from "../models/Participant.js";
import Friend from "../models/Friend.js";
import Block from "../models/Block.js";
import { pairKey } from "../utils/validate.js";
import { AppError } from "../libs/errors.js";

export const ensureUserInConversation = async (conversationId, userId) => {
    const participant = await Participant.findOne({
        conversation: conversationId,
        user: userId,
        deletedAt: null,
    });
    return Boolean(participant);
};

export const assertPrivateCallPermission = async (conversationId, userId) => {
    const participants = await Participant.find({
        conversation: conversationId,
        deletedAt: null,
    }).select("user");

    const otherUser = participants.find((participant) =>
        participant.user.toString() !== userId.toString()
    )?.user;

    if (!otherUser) {
        throw AppError.badRequest("Không tìm thấy người nhận");
    }

    const [userA, userB] = pairKey(userId, otherUser).split(":");
    const [isFriend, isBlocked] = await Promise.all([
        Friend.exists({ userA, userB }),
        Block.exists({
            $or: [
                { blocker: userId, blocked: otherUser },
                { blocker: otherUser, blocked: userId },
            ],
        }),
    ]);

    if (isBlocked) {
        throw AppError.forbidden("Không thể gọi người đã chặn hoặc bị chặn");
    }

    if (!isFriend) {
        throw AppError.forbidden("Bạn chỉ có thể gọi cho bạn bè");
    }

    return { otherUserId: otherUser.toString() };
};

export const updateCallStatusIfNeeded = async (callId) => {
    const [call, joinedCount] = await Promise.all([
        Call.findById(callId),
        CallParticipant.countDocuments({ callId, status: "joined" }),
    ]);

    if (!call || call.status === "ended") {
        return call;
    }

    if (joinedCount >= 2 && call.status !== "ongoing") {
        call.status = "ongoing";
    }

    if (!call.startTime && joinedCount >= 1) {
        call.startTime = new Date();
    }

    await call.save();
    return call;
};

export const closeCallIfNoActiveParticipants = async (callId) => {
    const [call, activeCount] = await Promise.all([
        Call.findById(callId),
        CallParticipant.countDocuments({
            callId,
            status: { $in: ["joined", "invited", "ringing"] },
        }),
    ]);

    if (!call || call.status === "ended") {
        return call;
    }

    if (activeCount === 0) {
        call.status = "ended";
        call.endTime = new Date();
        await CallParticipant.updateMany(
            { callId, status: { $in: ["invited", "ringing"] } },
            { $set: { status: "missed", leftAt: new Date() } },
        );
        await call.save();
    }

    return call;
};

// Đóng call: participant joined→left, invited/ringing→missed, call→ended. Dùng chung
// cho endCall, rejectCall(private), và call-timeout job.
export const endCallCleanup = async (callId, now = new Date(), { extraUserId } = {}) => {
    await CallParticipant.updateMany(
        { callId, status: "joined" },
        { $set: { status: "left", leftAt: now } },
    );
    await CallParticipant.updateMany(
        { callId, status: { $in: ["invited", "ringing"] } },
        { $set: { status: "missed", leftAt: now } },
    );
    if (extraUserId) {
        await CallParticipant.updateOne(
            { callId, userId: extraUserId },
            { $set: { status: "left", leftAt: now } },
        );
    }
};
