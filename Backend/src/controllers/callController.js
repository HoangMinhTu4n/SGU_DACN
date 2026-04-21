import crypto from "crypto";
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import Conversation from "../models/Conversation.js";
import Participant from "../models/Participant.js";
import Friend from "../models/Friend.js";
import Block from "../models/Block.js";
import { io } from "../socket/index.js";

const pair = (a, b) => (a < b ? [a, b] : [b, a]);

const getConversationParticipants = async (conversationId) => {
    const participants = await Participant.find({ conversation: conversationId })
        .populate({ path: "user", select: "displayName avatarUrl" });
    return participants;
};

const getCallParticipants = async (callId) => {
    return CallParticipant.find({ callId })
        .populate({ path: "userId", select: "displayName avatarUrl" });
};

const buildCallPayload = async (call) => {
    const participants = await getCallParticipants(call._id);
    return {
        ...call.toObject({ flattenMaps: true }),
        participants,
    };
};

const ensureUserInConversation = async (conversationId, userId) => {
    const participant = await Participant.findOne({ conversation: conversationId, user: userId });
    return Boolean(participant);
};

const ensurePrivateCallPermission = async (conversationId, userId) => {
    const participants = await Participant.find({ conversation: conversationId }).select("user");
    const otherUser = participants.find((participant) =>
        participant.user.toString() !== userId.toString()
    )?.user;

    if (!otherUser) {
        return { allowed: false, status: 400, message: "Không tìm thấy người nhận" };
    }

    const [userA, userB] = pair(userId.toString(), otherUser.toString());
    const [isFriend, isBlocked] = await Promise.all([
        Friend.findOne({ userA, userB }),
        Block.findOne({
            $or: [
                { blocker: userId, blocked: otherUser },
                { blocker: otherUser, blocked: userId },
            ],
        }),
    ]);

    if (isBlocked) {
        return { allowed: false, status: 403, message: "Không thể gọi người đã chặn hoặc bị chặn" };
    }

    if (!isFriend) {
        return { allowed: false, status: 403, message: "Bạn chỉ có thể gọi cho bạn bè" };
    }

    return { allowed: true, otherUserId: otherUser.toString() };
};

const updateCallStatusIfNeeded = async (callId) => {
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

const closeCallIfNoActiveParticipants = async (callId) => {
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
            { $set: { status: "missed", leftAt: new Date() } }
        );
        await call.save();
    }

    return call;
};

export const startCall = async (req, res) => {
    try {
        const { conversationId, type } = req.body;
        const userId = req.user._id;

        if (!conversationId || !type) {
            return res.status(400).json({ message: "conversationId và type là bắt buộc" });
        }

        if (!['audio', 'video'].includes(type)) {
            return res.status(400).json({ message: "Loại cuộc gọi không hợp lệ" });
        }

        const conversation = await Conversation.findById(conversationId);
        if (!conversation) {
            return res.status(404).json({ message: "Cuộc hội thoại không tồn tại" });
        }

        const isMember = await ensureUserInConversation(conversationId, userId);
        if (!isMember) {
            return res.status(403).json({ message: "Bạn không phải thành viên cuộc hội thoại này" });
        }

        if (conversation.type === "private") {
            const permission = await ensurePrivateCallPermission(conversationId, userId);
            if (!permission.allowed) {
                return res.status(permission.status).json({ message: permission.message });
            }
        }

        const existingCall = await Call.findOne({
            ConversationId: conversationId,
            status: { $in: ["initiated", "ringing", "ongoing"] },
        }).sort({ createdAt: -1 });

        if (existingCall) {
            const now = new Date();

            if (
                existingCall.status === "ringing" &&
                existingCall.callBy.toString() !== userId.toString()
            ) {
                existingCall.callBy = userId;
                await existingCall.save();

                await CallParticipant.updateMany(
                    { callId: existingCall._id, userId: { $ne: userId } },
                    { $set: { status: "invited" }, $unset: { joinedAt: "", leftAt: "" } }
                );

                let callerParticipant = await CallParticipant.findOne({
                    callId: existingCall._id,
                    userId,
                });

                if (!callerParticipant) {
                    callerParticipant = await CallParticipant.create({
                        callId: existingCall._id,
                        userId,
                        status: "joined",
                        joinedAt: now,
                    });
                } else {
                    callerParticipant.status = "joined";
                    callerParticipant.joinedAt = callerParticipant.joinedAt || now;
                    callerParticipant.leftAt = undefined;
                    await callerParticipant.save();
                }

                const updatedCall = await updateCallStatusIfNeeded(existingCall._id);
                const payload = await buildCallPayload(updatedCall);

                io.to(conversationId.toString()).emit("call:incoming", payload);

                return res.status(200).json({ call: payload });
            }

            let participant = await CallParticipant.findOne({
                callId: existingCall._id,
                userId,
            });

            let shouldEmitJoin = false;
            if (!participant) {
                participant = await CallParticipant.create({
                    callId: existingCall._id,
                    userId,
                    status: "joined",
                    joinedAt: now,
                });
                shouldEmitJoin = true;
            } else if (participant.status !== "joined") {
                participant.status = "joined";
                participant.joinedAt = participant.joinedAt || now;
                await participant.save();
                shouldEmitJoin = true;
            }

            const updatedCall = await updateCallStatusIfNeeded(existingCall._id);
            const payload = await buildCallPayload(updatedCall);

            if (shouldEmitJoin) {
                io.to(conversationId.toString()).emit("call:joined", {
                    callId: updatedCall._id,
                    userId,
                });
            }

            return res.status(200).json({ call: payload });
        }

        const roomId = crypto.randomUUID();
        const call = await Call.create({
            callBy: userId,
            ConversationId: conversationId,
            type,
            status: "ringing",
            roomId,
            startTime: new Date(),
        });

        const participants = await Participant.find({ conversation: conversationId });
        const now = new Date();
        await Promise.all(participants.map((participant) => {
            const status = participant.user.toString() === userId.toString() ? "joined" : "invited";
            return CallParticipant.create({
                callId: call._id,
                userId: participant.user,
                status,
                joinedAt: status === "joined" ? now : undefined,
            });
        }));

        const payload = await buildCallPayload(call);

        io.to(conversationId.toString()).emit("call:incoming", payload);

        return res.status(201).json({ call: payload });
    } catch (error) {
        console.error("Lỗi khi tạo cuộc gọi", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const joinCall = async (req, res) => {
    try {
        const { callId } = req.params;
        const userId = req.user._id;

        const call = await Call.findById(callId);
        if (!call) {
            return res.status(404).json({ message: "Cuộc gọi không tồn tại" });
        }
        if (call.status === "ended") {
            return res.status(400).json({ message: "Cuộc gọi đã kết thúc" });
        }

        const conversation = await Conversation.findById(call.ConversationId);
        if (conversation?.type === "private") {
            const permission = await ensurePrivateCallPermission(call.ConversationId, userId);
            if (!permission.allowed) {
                return res.status(permission.status).json({ message: permission.message });
            }
        }

        const callParticipant = await CallParticipant.findOne({ callId, userId });
        if (!callParticipant) {
            return res.status(403).json({ message: "Bạn không có quyền tham gia cuộc gọi này" });
        }

        callParticipant.status = "joined";
        callParticipant.joinedAt = callParticipant.joinedAt || new Date();
        await callParticipant.save();

        const updatedCall = await updateCallStatusIfNeeded(callId);
        const payload = await buildCallPayload(updatedCall);

        io.to(call.ConversationId.toString()).emit("call:joined", {
            callId,
            userId,
        });

        return res.status(200).json({ call: payload });
    } catch (error) {
        console.error("Lỗi khi tham gia cuộc gọi", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const leaveCall = async (req, res) => {
    try {
        const { callId } = req.params;
        const userId = req.user._id;

        const call = await Call.findById(callId);
        if (!call) {
            return res.status(404).json({ message: "Cuộc gọi không tồn tại" });
        }

        const callParticipant = await CallParticipant.findOne({ callId, userId });
        if (!callParticipant) {
            return res.status(403).json({ message: "Bạn không có quyền rời cuộc gọi này" });
        }

        callParticipant.status = "left";
        callParticipant.leftAt = new Date();
        await callParticipant.save();

        const updatedCall = await closeCallIfNoActiveParticipants(callId);
        const payload = await buildCallPayload(updatedCall);

        io.to(call.ConversationId.toString()).emit("call:left", {
            callId,
            userId,
        });

        if (updatedCall.status === "ended") {
            io.to(call.ConversationId.toString()).emit("call:ended", payload);
        }

        return res.status(200).json({ call: payload });
    } catch (error) {
        console.error("Lỗi khi rời cuộc gọi", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const rejectCall = async (req, res) => {
    try {
        const { callId } = req.params;
        const userId = req.user._id;

        const call = await Call.findById(callId);
        if (!call) {
            return res.status(404).json({ message: "Cuộc gọi không tồn tại" });
        }

        const callParticipant = await CallParticipant.findOne({ callId, userId });
        if (!callParticipant) {
            return res.status(403).json({ message: "Bạn không có quyền từ chối cuộc gọi này" });
        }

        callParticipant.status = "rejected";
        callParticipant.leftAt = new Date();
        await callParticipant.save();

        const conversation = await Conversation.findById(call.ConversationId);

        let updatedCall = call;
        if (conversation?.type === "private") {
            const now = new Date();
            await CallParticipant.updateMany(
                { callId, status: "joined" },
                { $set: { status: "left", leftAt: now } }
            );
            await CallParticipant.updateMany(
                { callId, status: { $in: ["invited", "ringing"] } },
                { $set: { status: "missed", leftAt: now } }
            );

            call.status = "ended";
            call.endTime = now;
            await call.save();
            updatedCall = call;
        } else {
            updatedCall = await closeCallIfNoActiveParticipants(callId);
        }

        const payload = await buildCallPayload(updatedCall);

        io.to(call.ConversationId.toString()).emit("call:rejected", {
            callId,
            userId,
        });

        if (updatedCall.status === "ended") {
            io.to(call.ConversationId.toString()).emit("call:ended", payload);
        }

        return res.status(200).json({ call: payload });
    } catch (error) {
        console.error("Lỗi khi từ chối cuộc gọi", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const endCall = async (req, res) => {
    try {
        const { callId } = req.params;
        const userId = req.user._id;

        const call = await Call.findById(callId);
        if (!call) {
            return res.status(404).json({ message: "Cuộc gọi không tồn tại" });
        }

        if (call.callBy.toString() !== userId.toString()) {
            return res.status(403).json({ message: "Chỉ người bắt đầu cuộc gọi mới có thể kết thúc cuộc gọi." });
        }

        if (call.status === "ended") {
            const payload = await buildCallPayload(call);
            return res.status(200).json({ call: payload });
        }

        const now = new Date();
        await CallParticipant.updateMany(
            { callId, status: "joined" },
            { $set: { status: "left", leftAt: now } }
        );
        await CallParticipant.updateMany(
            { callId, status: { $in: ["invited", "ringing"] } },
            { $set: { status: "missed", leftAt: now } }
        );
        await CallParticipant.updateOne(
            { callId, userId },
            { $set: { status: "left", leftAt: now } }
        );

        call.status = "ended";
        call.endTime = now;
        await call.save();

        const payload = await buildCallPayload(call);

        io.to(call.ConversationId.toString()).emit("call:ended", payload);

        return res.status(200).json({ call: payload });
    } catch (error) {
        console.error("Lỗi khi kết thúc cuộc gọi", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const getCallHistory = async (req, res) => {
    try {
        const { conversationId } = req.params;
        const { limit = 20, cursor } = req.query;
        const userId = req.user._id;

        const isMember = await ensureUserInConversation(conversationId, userId);
        if (!isMember) {
            return res.status(403).json({ message: "Bạn không phải thành viên cuộc hội thoại này" });
        }

        const query = { ConversationId: conversationId };
        if (cursor) {
            query.createdAt = { $lt: new Date(cursor) };
        }

        let calls = await Call.find(query)
            .sort({ createdAt: -1 })
            .limit(Number(limit) + 1);

        let nextCursor = null;
        if (calls.length > Number(limit)) {
            const nextCall = calls[calls.length - 1];
            nextCursor = nextCall.createdAt.toISOString();
            calls.pop();
        }

        const callsWithParticipants = await Promise.all(calls.map(buildCallPayload));

        return res.status(200).json({ calls: callsWithParticipants, nextCursor });
    } catch (error) {
        console.error("Lỗi khi lấy lịch sử cuộc gọi", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};

export const getCallDetail = async (req, res) => {
    try {
        const { callId } = req.params;
        const userId = req.user._id;

        const call = await Call.findById(callId);
        if (!call) {
            return res.status(404).json({ message: "Cuộc gọi không tồn tại" });
        }

        const isMember = await ensureUserInConversation(call.ConversationId, userId);
        if (!isMember) {
            return res.status(403).json({ message: "Bạn không có quyền xem cuộc gọi này" });
        }

        const payload = await buildCallPayload(call);

        return res.status(200).json({ call: payload });
    } catch (error) {
        console.error("Lỗi khi lấy chi tiết cuộc gọi", error);
        return res.status(500).json({ message: "Đã xảy ra lỗi" });
    }
};
