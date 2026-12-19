// Socket.IO Redis adapter: đồng bộ room + broadcast cross-instance khi scale
// nhiều pod. Chỉ bật khi có REDIS_URL; đã tách pub/sub connection riêng để
// không chiếm Redis client dùng cho rate limit / distributed lock.
import Redis from "ioredis";
import { createAdapter } from "@socket.io/redis-adapter";
import { config } from "../config/index.js";
import { logger } from "./logger.js";

let pubClient = null;
let subClient = null;

export const setupSocketRedisAdapter = (io) => {
    const url = config.redisUrl;
    if (!url) {
        logger.info("Socket.IO Redis adapter tắt (không có REDIS_URL), chạy single-instance");
        return false;
    }

    pubClient = new Redis(url, { maxRetriesPerRequest: null });
    subClient = pubClient.duplicate();

    pubClient.on("error", (error) => logger.error("Socket redis pub error", { error }));
    subClient.on("error", (error) => logger.error("Socket redis sub error", { error }));

    io.adapter(createAdapter(pubClient, subClient));
    logger.info("Socket.IO Redis adapter đã bật");
    return true;
};

export const closeSocketRedisAdapter = async (io) => {
    try {
        await io?.of("/").adapter?.close?.();
    } catch (error) {
        logger.error("Lỗi đóng socket redis adapter", { error });
    }

    try {
        if (subClient) await subClient.quit();
        if (pubClient) await pubClient.quit();
    } catch (error) {
        logger.error("Lỗi đóng socket redis client", { error });
    } finally {
        subClient = null;
        pubClient = null;
    }
};
