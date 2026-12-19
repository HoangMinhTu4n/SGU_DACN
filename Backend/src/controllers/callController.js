import crypto from "crypto";
import mongoose from "mongoose";
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import Conversation from "../models/Conversation.js";
import Participant from "../models/Participant.js";
import { io } from "../libs/runtime.js";
import { isObjectId, parseLimit, parseCursor, buildCursor } from "../utils/validate.js";
import { withMongoTransaction } from "../libs/transaction.js";
import { emitCallEnded, getCallConversationId } from "../utils/socketEvents.js";
import { AppError } from "../libs/errors.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ensureUserInConversation, assertPrivateCallPermission, updateCallStatusIfNeeded, closeCallIfNoActiveParticipants, endCallCleanup } from "../services/callService.js";

const getCallParticipants = async (callId) => {
    return CallParticipant.find({ callId })
        .populate({ path: "userId", select: "displayName avatarUrl" });
};

const buildCallPayload = async (call) => {
    if (!call) {
        return null;
    }

    const participants = await getCallParticipants(call._id);
    return {
        ...call.toObject({ flattenMaps: true }),
        participants,
    };
};

// Chỉ báo incoming cho người khác trong conversation, không báo lại cho chính người gọi.
const emitCallIncoming = async (conversationId, callerId, payload) => {
    const members = await Participant.find({
        conversation: conversationId,
        deletedAt: null,
    }).select("user");

    members.forEach((member) => {
        const id = member.user.toString();
        if (id !== callerId.toString()) {
            io.to(id).emit("call:incoming", payload);
        }
    });
};

export const startCall = asyncHandler(async (req, res) => {
    const { conversationId, type } = req.body;
    const userId = req.user._id;

    if (!isObjectId(conversationId) || !["audio", "video"].includes(type)) {
        throw AppError.badRequest("conversationId hoặc type không hợp lệ");
    }

    const conversation = await Conversation.findOne({ _id: conversationId, deletedAt: null });
    if (!conversation) {
        throw AppError.notFound("Cuộc hội thoại không tồn tại");
    }

    if (!(await ensureUserInConversation(conversationId, userId))) {
        throw AppError.forbidden("Bạn không phải thành viên cuộc hội thoại này");
    }

    if (conversation.type === "private") {
        await assertPrivateCallPermission(conversationId, userId);
    }

    const existingCall = await Call.findOne({
        ConversationId: conversationId,
        status: { $in: ["initiated", "ringing", "ongoing"] },
    }).sort({ createdAt: -1 });

    if (existingCall) {
        const now = new Date();

        if (existingCall.status === "ringing" && existingCall.callBy.toString() !== userId.toString()) {
            existingCall.callBy = userId;
            await existingCall.save();

            await CallParticipant.updateMany(
                { callId: existingCall._id, userId: { $ne: userId } },
                { $set: { status: "invited" }, $unset: { joinedAt: "", leftAt: "" } },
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

            await emitCallIncoming(conversationId, userId, payload);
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
        if (updatedCall.status === "ringing" && updatedCall.callBy.toString() === userId.toString()) {
            await emitCallIncoming(conversationId, userId, payload);
        }

        return res.status(200).json({ call: payload });
    }

    const roomId = crypto.randomUUID();
    const participants = await Participant.find({
        conversation: conversationId,
        deletedAt: null,
    });
    const now = new Date();
    let call;

    await withMongoTransaction(async (session) => {
        const options = session ? { session } : {};
        const created = await Call.create([{
            callBy: userId,
            ConversationId: conversationId,
            type,
            status: "ringing",
            roomId,
        }], options);

        call = created[0];

        try {
            await CallParticipant.insertMany(participants.map((participant) => {
                const status = participant.user.toString() === userId.toString() ? "joined" : "invited";
                return {
                    callId: call._id,
                    userId: participant.user,
                    status,
                    joinedAt: status === "joined" ? now : undefined,
                };
            }), options);
        } catch (error) {
            await Call.deleteOne({ _id: call._id }, options);
            throw error;
        }
    });

    const payload = await buildCallPayload(call);
    await emitCallIncoming(conversationId, userId, payload);
    return res.status(201).json({ call: payload });
});

export const joinCall = asyncHandler(async (req, res) => {
    const { callId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(callId)) {
        throw AppError.badRequest("callId không hợp lệ");
    }

    const call = await Call.findById(callId);
    if (!call || call.status === "ended") {
        throw AppError.notFound("Cuộc gọi không tồn tại hoặc đã kết thúc");
    }

    if (!(await ensureUserInConversation(getCallConversationId(call), userId))) {
        throw AppError.forbidden("Bạn không còn trong cuộc hội thoại này");
    }

    const conversation = await Conversation.findById(getCallConversationId(call));
    if (conversation?.type === "private") {
        await assertPrivateCallPermission(getCallConversationId(call), userId);
    }

    const callParticipant = await CallParticipant.findOne({ callId, userId });
    if (!callParticipant || !["invited", "ringing", "joined"].includes(callParticipant.status)) {
        throw AppError.forbidden("Bạn không có quyền tham gia cuộc gọi này");
    }

    const alreadyJoined = callParticipant.status === "joined";
    if (!alreadyJoined) {
        callParticipant.status = "joined";
        callParticipant.joinedAt = callParticipant.joinedAt || new Date();
        await callParticipant.save();
    }

    const updatedCall = await updateCallStatusIfNeeded(callId);
    const payload = await buildCallPayload(updatedCall);

    if (!alreadyJoined) {
        io.to(getCallConversationId(call).toString()).emit("call:joined", { callId, userId });
    }

    return res.status(200).json({ call: payload });
});

export const leaveCall = asyncHandler(async (req, res) => {
    const { callId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(callId)) {
        throw AppError.badRequest("callId không hợp lệ");
    }

    const call = await Call.findById(callId);
    if (!call || call.status === "ended") {
        throw AppError.notFound("Cuộc gọi không tồn tại hoặc đã kết thúc");
    }

    const callParticipant = await CallParticipant.findOne({ callId, userId });
    if (!callParticipant || !["invited", "ringing", "joined"].includes(callParticipant.status)) {
        throw AppError.forbidden("Bạn không có quyền rời cuộc gọi này");
    }

    callParticipant.status = "left";
    callParticipant.leftAt = new Date();
    await callParticipant.save();

    const conversation = await Conversation.findById(getCallConversationId(call));
    let updatedCall;
    if (conversation?.type === "private") {
        const now = new Date();
        await endCallCleanup(callId, now);
        call.status = "ended";
        call.endTime = now;
        await call.save();
        updatedCall = call;
    } else {
        updatedCall = await closeCallIfNoActiveParticipants(callId);
    }
    const payload = await buildCallPayload(updatedCall);

    io.to(getCallConversationId(call).toString()).emit("call:left", { callId, userId });

    if (updatedCall.status === "ended") {
        emitCallEnded(io, call, payload);
    }

    return res.status(200).json({ call: payload });
});

export const rejectCall = asyncHandler(async (req, res) => {
    const { callId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(callId)) {
        throw AppError.badRequest("callId không hợp lệ");
    }

    const call = await Call.findById(callId);
    if (!call || call.status === "ended") {
        throw AppError.notFound("Cuộc gọi không tồn tại hoặc đã kết thúc");
    }

    // Không cho reject để kết thúc một cuộc gọi đã ongoing.
    if (call.status === "ongoing") {
        throw AppError.badRequest("Cuộc gọi đã bắt đầu, hãy rời cuộc gọi");
    }

    const callParticipant = await CallParticipant.findOne({ callId, userId });
    if (!callParticipant || !["invited", "ringing", "joined"].includes(callParticipant.status)) {
        throw AppError.forbidden("Bạn không có quyền từ chối cuộc gọi này");
    }

    callParticipant.status = "rejected";
    callParticipant.leftAt = new Date();
    await callParticipant.save();

    const conversation = await Conversation.findById(getCallConversationId(call));

    let updatedCall = call;
    if (conversation?.type === "private") {
        const now = new Date();
        await endCallCleanup(callId, now);

        call.status = "ended";
        call.endTime = now;
        await call.save();
    } else {
        updatedCall = await closeCallIfNoActiveParticipants(callId);
    }

    const payload = await buildCallPayload(updatedCall);

    io.to(getCallConversationId(call).toString()).emit("call:rejected", { callId, userId });

    if (updatedCall.status === "ended") {
        emitCallEnded(io, call, payload);
    }

    return res.status(200).json({ call: payload });
});

export const endCall = asyncHandler(async (req, res) => {
    const { callId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(callId)) {
        throw AppError.badRequest("callId không hợp lệ");
    }

    const call = await Call.findById(callId);
    if (!call) {
        throw AppError.notFound("Cuộc gọi không tồn tại");
    }

    if (call.callBy.toString() !== userId.toString()) {
        throw AppError.forbidden("Chỉ người bắt đầu cuộc gọi mới có thể kết thúc cuộc gọi.");
    }

    if (call.status === "ended") {
        return res.status(200).json({ call: await buildCallPayload(call) });
    }

    const now = new Date();
    await endCallCleanup(callId, now, { extraUserId: userId });

    call.status = "ended";
    call.endTime = now;
    await call.save();

    const payload = await buildCallPayload(call);
    emitCallEnded(io, call, payload);

    return res.status(200).json({ call: payload });
});

export const getCallHistory = asyncHandler(async (req, res) => {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(conversationId)) {
        throw AppError.badRequest("conversationId không hợp lệ");
    }

    const limit = parseLimit(req.query.limit, 20, { min: 1, max: 100 });
    const cursor = parseCursor(req.query.cursor);

    if (!(await ensureUserInConversation(conversationId, userId))) {
        throw AppError.forbidden("Bạn không phải thành viên cuộc hội thoại này");
    }

    // aggregate không cast như find(): phải tạo ObjectId trước khi query.
    const query = { ConversationId: new mongoose.Types.ObjectId(conversationId) };
    if (cursor) {
        query.$or = [
            { createdAt: { $lt: cursor.date } },
            { createdAt: cursor.date, _id: { $lt: new mongoose.Types.ObjectId(cursor.id) } },
        ];
    }

    // B2.3: sort/cursor/limit ở DB + $lookup participants — hết N+1, không sort JS.
    let calls = await Call.aggregate([
        { $match: query },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: limit + 1 },
        {
            $lookup: {
                from: "callparticipants",
                let: { callId: "$_id" },
                pipeline: [
                    { $match: { $expr: { $eq: ["$callId", "$$callId"] } } },
                    {
                        $lookup: {
                            from: "users",
                            localField: "userId",
                            foreignField: "_id",
                            pipeline: [{ $project: { displayName: 1, avatarUrl: 1 } }],
                            as: "userDocs",
                        },
                    },
                    { $unwind: { path: "$userDocs", preserveNullAndEmptyArrays: true } },
                    { $addFields: { userId: { $ifNull: ["$userDocs", "$userId"] } } },
                    { $project: { userDocs: 0 } },
                ],
                as: "participants",
            },
        },
    ]);

    let nextCursor = null;
    if (calls.length > limit) {
        nextCursor = buildCursor(calls[calls.length - 1]);
        calls.pop();
    }

    return res.status(200).json({ calls, nextCursor });
});

export const getCallDetail = asyncHandler(async (req, res) => {
    const { callId } = req.params;
    const userId = req.user._id;

    if (!isObjectId(callId)) {
        throw AppError.badRequest("callId không hợp lệ");
    }

    const call = await Call.findById(callId);
    if (!call) {
        throw AppError.notFound("Cuộc gọi không tồn tại");
    }

    if (!(await ensureUserInConversation(getCallConversationId(call), userId))) {
        throw AppError.forbidden("Bạn không có quyền xem cuộc gọi này");
    }

    return res.status(200).json({ call: await buildCallPayload(call) });
});
