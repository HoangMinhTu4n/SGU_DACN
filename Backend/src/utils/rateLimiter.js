import { logger } from '../libs/logger.js';
import { getRedis } from "../libs/redis.js";

// Fallback in-memory cho môi trường không có Redis (dev/test/single instance).
const buckets = new Map();

// Dùng trong test để reset state giữa các case.
export const resetRateLimits = () => buckets.clear();

const RATE_LIMIT_LUA = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
return current
`;

// Ưu tiên userId (sau auth) để nhiều user cùng IP không chung một bucket.
// Với endpoint pre-auth (sign-in/refresh) vẫn dùng IP sau trust proxy.
const clientKeyOf = (req) => req.user?._id?.toString() || req.ip || req.socket?.remoteAddress || "unknown";

const reject = (res, windowMs, resetAt, message) => {
    res.setHeader("Retry-After", Math.ceil((resetAt - Date.now()) / 1000));
    return res.status(429).json({ message });
};

const memoryLimit = (req, res, next, { windowMs, max, keyPrefix, message }) => {
    const now = Date.now();
    const clientKey = clientKeyOf(req);
    const key = `${keyPrefix}:${clientKey}`;

    let bucket = buckets.get(key);
    if (!bucket || now >= bucket.resetAt) {
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
    }

    if (buckets.size > 5000) {
        for (const [storedKey, value] of buckets) {
            if (now >= value.resetAt) {
                buckets.delete(storedKey);
            }
        }
    }

    bucket.count += 1;
    if (bucket.count > max) {
        return reject(res, windowMs, bucket.resetAt, message);
    }

    return next();
};

const redisLimit = async (redis, req, res, next, options) => {
    const { windowMs, max, keyPrefix, message } = options;
    const clientKey = clientKeyOf(req);
    const key = `ratelimit:${keyPrefix}:${clientKey}`;

    const count = await redis.eval(RATE_LIMIT_LUA, 1, key, windowMs);
    if (count > max) {
        const ttl = await redis.pttl(key);
        return reject(res, windowMs, Date.now() + Math.max(ttl, 0), message);
    }

    return next();
};

export const createRateLimiter = ({
    windowMs = 60 * 1000,
    max = 10,
    keyPrefix = "default",
    message = "Quá nhiều yêu cầu, vui lòng thử lại sau",
} = {}) => {
    const options = { windowMs, max, keyPrefix, message };

    return async (req, res, next) => {
        const redis = getRedis();

        if (redis) {
            try {
                return await redisLimit(redis, req, res, next, options);
            } catch (error) {
                logger.error("Redis rate limiter lỗi, fallback memory:", error?.message);
            }
        }

        return memoryLimit(req, res, next, options);
    };
};
