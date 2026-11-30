import crypto from "crypto";
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import { io } from "../socket/index.js";
import { getRedis } from "../libs/redis.js";

const RINGING_TTL_MS = 90 * 1000;
const INITIATED_TTL_MS = 5 * 60 * 1000;
const TICK_MS = 30 * 1000;
const LOCK_KEY = "joychat:call-timeout:lock";

const closeStaleCall = async (call, now) => {
    await CallParticipant.updateMany(
        { callId: call._id, status: "joined" },
        { $set: { status: "left", leftAt: now } },
    );
    await CallParticipant.updateMany(
        { callId: call._id, status: { $in: ["invited", "ringing"] } },
        { $set: { status: "missed", leftAt: now } },
    );

    call.status = "ended";
    call.endTime = now;
    await call.save();

    const participants = await CallParticipant.find({ callId: call._id })
        .populate({ path: "userId", select: "displayName avatarUrl" });

    io.to(call.ConversationId.toString()).emit("call:ended", {
        ...call.toObject({ flattenMaps: true }),
        participants,
        reason: "timeout",
    });
};

// Khi chạy nhiều instance, chỉ một instance được quét trong mỗi tick.
const acquireLock = async () => {
    const redis = getRedis();
    if (!redis) {
        return null;
    }

    const token = crypto.randomUUID();
    const acquired = await redis.set(LOCK_KEY, token, "NX", "PX", TICK_MS * 2);
    return acquired ? token : null;
};

const releaseLock = async (token) => {
    const redis = getRedis();
    if (!redis || !token) {
        return;
    }

    const current = await redis.get(LOCK_KEY);
    if (current === token) {
        await redis.del(LOCK_KEY);
    }
};

export const startCallTimeoutJob = () => {
    const interval = setInterval(async () => {
        let lockToken = null;

        try {
            lockToken = await acquireLock();
            if (lockToken === null && getRedis()) {
                return; // instance khác đang giữ lock
            }

            const now = new Date();
            const staleCalls = await Call.find({
                $or: [
                    { status: "initiated", createdAt: { $lt: new Date(now.getTime() - INITIATED_TTL_MS) } },
                    { status: "ringing", createdAt: { $lt: new Date(now.getTime() - RINGING_TTL_MS) } },
                ],
            });

            for (const call of staleCalls) {
                await closeStaleCall(call, now);
            }
        } catch (error) {
            console.error("Lỗi call timeout job:", error);
        } finally {
            await releaseLock(lockToken);
        }
    }, TICK_MS);

    interval.unref?.();
    return interval;
};
