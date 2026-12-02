import crypto from "crypto";
import Call from "../models/Call.js";
import CallParticipant from "../models/CallParticipant.js";
import { io } from "../socket/index.js";
import { getRedis } from "../libs/redis.js";
import { config } from "../config/index.js";
import { emitCallEnded } from "../utils/socketEvents.js";
import { logger } from "../libs/logger.js";

const { ringingTtlMs, initiatedTtlMs, tickMs, lockKey } = config.call;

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

    emitCallEnded(io, call, {
        ...call.toObject({ flattenMaps: true }),
        participants,
        reason: "timeout",
    });
};

// SETNX + PX: chỉ một instance được quét trong mỗi tick.
const acquireLock = async () => {
    const redis = getRedis();
    if (!redis) {
        return null;
    }

    const token = crypto.randomUUID();
    const acquired = await redis.set(lockKey, token, "NX", "PX", tickMs * 2);
    return acquired ? token : null;
};

// GET rồi DEL có race: instance cũ có thể xóa lock của instance mới.
// Dùng Lua compare-and-del để release nguyên tử.
const RELEASE_LUA = `
local current = redis.call('GET', KEYS[1])
if current == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

const releaseLock = async (token) => {
    const redis = getRedis();
    if (!redis || !token) {
        return;
    }

    await redis.eval(RELEASE_LUA, 1, lockKey, token);
};

let activeInterval = null;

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
                    { status: "initiated", createdAt: { $lt: new Date(now.getTime() - initiatedTtlMs) } },
                    { status: "ringing", createdAt: { $lt: new Date(now.getTime() - ringingTtlMs) } },
                ],
            });

            for (const call of staleCalls) {
                await closeStaleCall(call, now);
            }
        } catch (error) {
            logger.error("Lỗi call timeout job", { error });
        } finally {
            await releaseLock(lockToken);
        }
    }, tickMs);

    interval.unref?.();
    activeInterval = interval;
    return interval;
};

export const stopCallTimeoutJob = (interval = activeInterval) => {
    if (interval) {
        clearInterval(interval);
    }
    if (activeInterval === interval) {
        activeInterval = null;
    }
};
