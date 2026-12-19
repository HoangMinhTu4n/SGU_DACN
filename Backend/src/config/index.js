// Cấu hình tập trung: đọc env một lần, validate ở startup (production).
// Mọi module khác import từ đây thay vì đọc process.env rải rác.
// Không import dotenv ở đây: việc load .env thuộc về entrypoint (server.js,
// scripts/migrate.js, vitest.config.js). Import ở đây sẽ làm test đọc nhầm
// .env local (vd MONGODB_TRANSACTIONS=true) và đập vào mongod standalone.

const parseOrigins = (value) => String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const positiveNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const boolFrom = (value, fallback = false) => {
    if (value === undefined || value === null || value === "") {
        return fallback;
    }
    return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
};

const trustProxyFrom = (value, nodeEnv) => {
    if (value === undefined || value === null || value === "") {
        return nodeEnv === "production" ? 1 : false;
    }

    const normalized = String(value).trim().toLowerCase();
    if (normalized === "true") return true;
    if (normalized === "false") return false;

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : String(value).trim();
};

const nodeEnv = process.env.NODE_ENV || "development";
const clientOrigins = parseOrigins(process.env.CLIENT_URL || process.env.CLIENT_URLS);

export const config = Object.freeze({
    nodeEnv,
    isProduction: nodeEnv === "production",
    isTest: nodeEnv === "test",

    port: positiveNumber(process.env.PORT, 5001),
    mongoUri: process.env.MONGODB_CONNECTION_STRING || "",
    accessTokenSecret: process.env.ACCESS_TOKEN_SECRET || "",
    redisUrl: process.env.REDIS_URL || "",
    logLevel: String(process.env.LOG_LEVEL || "info").toLowerCase(),

    clientOrigins,
    // Express/socket.io nhận string cho 1 origin, mảng cho nhiều origin.
    corsOrigin: clientOrigins.length > 1 ? clientOrigins : (clientOrigins[0] || false),
    trustProxy: trustProxyFrom(process.env.TRUST_PROXY, nodeEnv),

    cookie: Object.freeze({
        secure: nodeEnv === "production",
        sameSite: nodeEnv === "production" ? "none" : "lax",
    }),

    auth: Object.freeze({
        accessTokenTtl: "15m",
        refreshTokenTtlMs: 14 * 24 * 60 * 60 * 1000,
        refreshGraceMs: 60 * 1000,
        maxSessionsPerUser: 10,
    }),

    rateLimits: Object.freeze({
        signIn: Object.freeze({ windowMs: 15 * 60 * 1000, max: 10, keyPrefix: "sign-in" }),
        refresh: Object.freeze({ windowMs: 60 * 1000, max: 30, keyPrefix: "refresh" }),
        friendRequest: Object.freeze({
            windowMs: 60 * 1000,
            max: 10,
            keyPrefix: "friend-request",
        }),
    }),

    call: Object.freeze({
        ringingTtlMs: 90 * 1000,
        initiatedTtlMs: 5 * 60 * 1000,
        tickMs: 30 * 1000,
        lockKey: "joychat:call-timeout:lock",
        sharedCallWindowMs: 2 * 60 * 60 * 1000,
        allowedSignalTypes: Object.freeze(["ready", "offer", "answer", "ice"]),
        maxSignalDataLength: 128 * 1024,
    }),

    upload: Object.freeze({
        avatarMaxBytes: 1 * 1024 * 1024,
        messageMaxBytes: 25 * 1024 * 1024,
        cloudinaryTimeoutMs: 120000,
        maxAttempts: 2,
    }),

    transactionsEnabled: boolFrom(process.env.MONGODB_TRANSACTIONS, false),
    groupAdminOnly: boolFrom(process.env.GROUP_ADMIN_ONLY, false),

    cloudinary: Object.freeze({
        cloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
        apiKey: process.env.CLOUDINARY_API_KEY || "",
        apiSecret: process.env.CLOUDINARY_API_SECRET || "",
        timeoutMs: 120000,
        secure: true,
    }),

    searchLimit: 20,
    maxBioLength: 500,
});

// Chỉ fail-fast ở production: dev/test cho phép chạy thiếu vài biến để dễ debug.
export const assertConfig = () => {
    if (!config.isProduction) {
        return;
    }

    const missing = [];
    if (!config.mongoUri) missing.push("MONGODB_CONNECTION_STRING");
    if (!config.accessTokenSecret || config.accessTokenSecret.length < 32) {
        missing.push("ACCESS_TOKEN_SECRET (>= 32 ký tự)");
    }
    if (config.clientOrigins.length === 0) missing.push("CLIENT_URL");

    if (missing.length > 0) {
        throw new Error(`Thiếu/cấu hình sai biến môi trường production: ${missing.join(", ")}`);
    }
};
