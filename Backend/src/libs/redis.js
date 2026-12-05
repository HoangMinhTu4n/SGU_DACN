import { logger } from "./logger.js";
import Redis from "ioredis";
import { config } from "../config/index.js";

let client = null;

// Shared client, chỉ tạo khi có REDIS_URL. Không có Redis thì chạy chế độ single-instance.
export const getRedis = () => {
    if (!config.redisUrl) {
        return null;
    }

    if (!client) {
        client = new Redis(config.redisUrl, {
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
