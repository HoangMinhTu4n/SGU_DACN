// Phải load env trước mọi import khác: socket/index.js đọc CORS, logger đọc LOG_LEVEL
// và config đọc env lúc module được evaluate.
import "dotenv/config";
import { logger } from "./libs/logger.js";

import { server, io } from "./socket/index.js";
import { configureApp } from "./app.js";
import { config, assertConfig } from "./config/index.js";
import { connectDB, disconnectDB } from "./libs/db.js";
import { closeRedis } from "./libs/redis.js";
import { closeSocketRedisAdapter } from "./libs/socketAdapter.js";
import { startCallTimeoutJob, stopCallTimeoutJob } from "./jobs/callTimeout.js";

assertConfig();

configureApp();

const { port } = config;
let callTimeoutInterval = null;

server.on("error", (error) => {
    logger.error(`Lỗi server listen trên port ${port}:`, error);
    process.exit(1);
});

connectDB().then(() => {
    server.listen(port, () => {
        logger.info(`Server is running on port ${port}`);
        callTimeoutInterval = startCallTimeoutJob();
    });
});

let shuttingDown = false;
const shutdown = async (signal) => {
    if (shuttingDown) {
        return;
    }
    shuttingDown = true;
    logger.info(`${signal} received, shutting down...`);

    stopCallTimeoutJob(callTimeoutInterval);

    const hardExit = setTimeout(() => process.exit(1), 10000);
    hardExit.unref();

    try {
        // Đóng socket trước: nếu không, connection WebSocket dài hạn có thể làm
        // server.close() không bao giờ gọi callback.
        await closeSocketRedisAdapter(io);
        await new Promise((resolve) => io.close(resolve));
        await new Promise((resolve) => {
            if (!server.listening) {
                resolve();
                return;
            }
            server.close(resolve);
        });
        await disconnectDB();
        await closeRedis();
        clearTimeout(hardExit);
        process.exit(0);
    } catch (error) {
        logger.error("Lỗi khi shutting down:", error);
        process.exit(1);
    }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (reason) => {
    logger.error("[UnhandledRejection]", reason);
    shutdown("unhandledRejection");
});
process.on("uncaughtException", (error) => {
    logger.error("[UncaughtException]", error);
    shutdown("uncaughtException");
});
