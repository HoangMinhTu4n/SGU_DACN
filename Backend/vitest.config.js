import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        globalSetup: "./tests/globalSetup.js",
        setupFiles: "./tests/setup.js",
        env: {
            ACCESS_TOKEN_SECRET: "test-access-secret",
            CLIENT_URL: "http://localhost:5173",
            NODE_ENV: "test",
        },
        pool: "forks",
        fileParallelism: false,
        testTimeout: 30000,
        hookTimeout: 60000,
    },
});
