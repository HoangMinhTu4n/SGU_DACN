import { logger } from './logger.js';
import Redis from "ioredis";

let client = null;

// Shared client, chỉ tạo khi có REDIS_URL. Không có Redis thì chạy chế độ single-instance.
export const getRedis = () => {
    if (!process.env.REDIS_URL) {
        return null;
    }

    if (!client) {
        client = new Redis(process.env.REDIS_URL, {
            maxRetriesPerRequest: 2,
            enableOfflineQueue: false,
            lazyConnect: false,
        });

        client.on("error", (error) => {
            logger.error("Redis error:", error?.message);
        });
    }

    return client;
};

export const closeRedis = async () => {
    if (!client) {
        return;
    }

    await client.quit();
    client = null;
};
