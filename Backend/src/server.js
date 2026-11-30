// Phải load env trước mọi import khác: socket/index.js đọc CLIENT_URL lúc module được evaluate.
import "dotenv/config";

import { server } from "./socket/index.js";
import { configureApp } from "./app.js";
import { connectDB, disconnectDB } from "./libs/db.js";
import { closeRedis } from "./libs/redis.js";
import { startCallTimeoutJob } from "./jobs/callTimeout.js";

const PORT = process.env.PORT || 5001;

configureApp();

connectDB().then(() => {
    server.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
        startCallTimeoutJob();
    });
});

const shutdown = (signal) => {
    console.log(`${signal} received, shutting down...`);
    server.close(async () => {
        await disconnectDB();
        await closeRedis();
        process.exit(0);
    });

    setTimeout(() => process.exit(1), 10000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
