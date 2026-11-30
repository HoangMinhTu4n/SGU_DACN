import { beforeAll, afterEach, afterAll, inject } from "vitest";
import mongoose from "mongoose";

import { configureApp } from "../src/app.js";
import { io, server } from "../src/socket/index.js";
import { resetRateLimits } from "../src/utils/rateLimiter.js";
import { closeRedis } from "../src/libs/redis.js";

beforeAll(async () => {
    process.env.MONGODB_CONNECTION_STRING = inject("mongoUri");
    await mongoose.connect(process.env.MONGODB_CONNECTION_STRING);
    configureApp();

    // Port 0 = random, tránh conflict với server đang chạy locally.
    await new Promise((resolve) => server.listen(0, resolve));
});

afterEach(async () => {
    resetRateLimits();
    // deleteMany giữ lại index (dropDatabase sẽ làm mất unique index).
    await Promise.all(Object.values(mongoose.models).map((model) => model.deleteMany({})));
});

afterAll(async () => {
    await new Promise((resolve) => io.close(resolve));
    await closeRedis();
    await mongoose.disconnect();
});
