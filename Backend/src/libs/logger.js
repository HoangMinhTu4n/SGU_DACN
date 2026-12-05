// Structured logger không cần dependency ngoài.
// JSON một dòng/event, có level, timestamp, requestId (qua AsyncLocalStorage),
// và redaction secret. Thay cho console.* rải rác.
import { requestContext } from "./requestContext.js";
import { config } from "../config/index.js";

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

const activeLevel = LEVELS[config.logLevel] ?? LEVELS.info;

const REDACT_KEYS = new Set([
    "password", "hashedPassword", "hashedpassword",
    "accesstoken", "accessToken", "refreshToken", "previousRefreshToken", "token",
    "authorization", "cookie", "set-cookie", "api_secret", "apiSecret",
    "secret", "cloudinary_api_secret", "access_token_secret",
    "mongodb_connection_string", "redis_url",
]);

const isSensitiveKey = (key) => REDACT_KEYS.has(String(key).toLowerCase());

const redact = (value, seen = new WeakSet()) => {
    if (value === null || typeof value !== "object") {
        return value;
    }
    if (value instanceof Error) {
        return { name: value.name, message: value.message, stack: value.stack };
    }
    if (seen.has(value)) {
        return "[Circular]";
    }
    seen.add(value);

    if (Array.isArray(value)) {
        return value.map((item) => redact(item, seen));
    }

    const out = {};
    for (const [key, val] of Object.entries(value)) {
        out[key] = isSensitiveKey(key) ? "[REDACTED]" : redact(val, seen);
    }
    return out;
};

const isPlainObject = (value) => value !== null
    && typeof value === "object"
    && !Array.isArray(value)
    && !(value instanceof Error);

// meta phải spread an toàn: chỉ plain object mới merge; Error serialize; còn lại wrap {value}.
const metaFields = (meta) => {
    if (meta === undefined) {
        return {};
    }
    if (meta instanceof Error) {
        return redact(meta);
    }
    if (isPlainObject(meta)) {
        return redact(meta);
    }
    return { value: redact(meta) };
};

const write = (level, message, meta = {}) => {
    if (LEVELS[level] < activeLevel) {
        return;
    }

    const store = requestContext.getStore();
    const record = {
        ts: new Date().toISOString(),
        level,
        msg: message,
        pid: process.pid,
        ...(store?.requestId ? { requestId: store.requestId } : {}),
        ...metaFields(meta),
    };

    const line = JSON.stringify(record) + "\n";
    if (level === "error" || level === "warn") {
        process.stderr.write(line);
    } else {
        process.stdout.write(line);
    }
};

export const logger = {
    debug: (message, meta) => write("debug", message, meta),
    info: (message, meta) => write("info", message, meta),
    warn: (message, meta) => write("warn", message, meta),
    error: (message, meta) => write("error", message, meta),
};

// Giữ tên console.* cũ ở chỗ chưa migrate nhưng output vẫn structured.
export const consoleCompat = {
    log: (message, meta) => logger.info(String(message), meta && typeof meta === "object" ? meta : { value: meta }),
    info: (message, meta) => logger.info(String(message), meta && typeof meta === "object" ? meta : { value: meta }),
    warn: (message, meta) => logger.warn(String(message), meta && typeof meta === "object" ? meta : { value: meta }),
    error: (message, meta) => logger.error(String(message), meta && typeof meta === "object" ? meta : { value: meta }),
};
