/**
 * Automated E2E WebRTC test (thay smoke tay).
 *
 * Chạy mongod thật tạm (mongodb-memory-server) + backend + Vite frontend,
 * mở 2 browser context bằng Microsoft Edge đã cài, dùng fake media,
 * tạo cuộc gọi video 1-1 rồi verify:
 *   - cả hai peer RTCPeerConnection connectionState = "connected"
 *   - nhận remote track
 *   - candidate pair thành công; log `ICE relay candidate dùng: true|false` (relay = đi TURN/Metered)
 *
 *   npm run test:e2e
 */
import assert from "node:assert/strict";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "../../Frontend");

const getFreePort = () => new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
        const { port } = srv.address();
        srv.close((err) => (err ? reject(err) : resolve(port)));
    });
});

const waitForHttp = async (url, timeoutMs = 30000) => {
    const start = Date.now();
    // eslint-disable-next-line no-constant-condition
    while (true) {
        try {
            const res = await fetch(url);
            if (res.ok) return;
        } catch {
            // chưa sẵn sàng
        }

        if (Date.now() - start > timeoutMs) {
            throw new Error(`Timeout chờ ${url}`);
        }

        await new Promise((r) => setTimeout(r, 500));
    }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const extractCookie = (setCookieHeaders, name) => {
    const all = [];
    for (const header of setCookieHeaders || []) {
        header.split(/,(?=[^;]+=)/).forEach((part) => all.push(part.trim()));
    }

    const found = all.find((part) => part.startsWith(`${name}=`));
    return found ? found.slice(name.length + 1).split(";")[0] : null;
};

const instrumentation = () => {
    const OriginalPC = window.RTCPeerConnection;
    const pcs = [];
    const tracks = [];

    function WrappedPC(config, ...rest) {
        const pc = new OriginalPC(config || {}, ...rest);
        pcs.push(pc);
        pc.addEventListener("track", (event) => {
            tracks.push({
                kind: event.track.kind,
                streams: event.streams?.length ?? 0,
            });
        });
        return pc;
    }

    WrappedPC.prototype = OriginalPC.prototype;
    if (OriginalPC.generateCertificate) {
        WrappedPC.generateCertificate = OriginalPC.generateCertificate.bind(OriginalPC);
    }

    window.RTCPeerConnection = WrappedPC;
    window.__pcs = pcs;
    window.__tracks = tracks;
};

async function main() {
    const backendPort = await getFreePort();
    const frontendPort = await getFreePort();
    const backendURL = `http://127.0.0.1:${backendPort}`;
    const frontendURL = `http://127.0.0.1:${frontendPort}`;

    process.env.NODE_ENV = "development";
    process.env.ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || "e2e-secret";
    process.env.CLIENT_URL = frontendURL;

    const mongod = await MongoMemoryServer.create();
    const mongoUri = mongod.getUri("joychat_e2e");

    let server;
    let vite;
    let browser;
    let contextA;
    let contextB;

    try {
        await mongoose.connect(mongoUri, { autoIndex: true });

        const { configureApp } = await import("../src/app.js");
        const socketModule = await import("../src/socket/index.js");
        const User = (await import("../src/models/User.js")).default;
        const Friend = (await import("../src/models/Friend.js")).default;
        const Conversation = (await import("../src/models/Conversation.js")).default;
        const Participant = (await import("../src/models/Participant.js")).default;
        const { hashPassword } = await import("../src/utils/hash.js");

        configureApp();
        server = socketModule.server;
        await new Promise((resolve) => server.listen(backendPort, "127.0.0.1", resolve));

        // --- Seed 2 user + friendship + conversation 1-1 ---
        const testPassword = crypto.randomBytes(16).toString("hex");
        const hashed = await hashPassword(testPassword);
        const alice = await User.create({ username: "alice", email: "alice@e2e.dev", displayName: "Alice", hashedPassword: hashed });
        const bob = await User.create({ username: "bob", email: "bob@e2e.dev", displayName: "Bob", hashedPassword: hashed });

        const [userA, userB] = [alice._id.toString(), bob._id.toString()].sort();
        await Friend.create({ userA, userB });

        const key = `${userA}:${userB}`;
        const conversation = await Conversation.create({ type: "private", key, lastMessageAt: new Date() });
        await Participant.insertMany([
            { user: alice._id, conversation: conversation._id },
            { user: bob._id, conversation: conversation._id },
        ]);

        // --- Khởi động Vite frontend (spawn node trực tiếp, không shell) ---
        const viteBin = path.join(FRONTEND_DIR, "node_modules", "vite", "bin", "vite.js");
        vite = spawn(process.execPath, [viteBin, "--host", "127.0.0.1", "--port", String(frontendPort)], {
            cwd: FRONTEND_DIR,
            stdio: "ignore",
            env: {
                ...process.env,
                VITE_API_URL: `${backendURL}/api`,
                VITE_SOCKET_URL: backendURL,
            },
        });

        await waitForHttp(frontendURL, 60000);

        // --- Sign-in qua API để lấy refresh cookie ---
        const signIn = async (username) => {
            const res = await fetch(`${backendURL}/api/auth/sign-in`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, password: testPassword }),
            });

            assert.equal(res.status, 200, `sign-in ${username}`);
            const body = await res.json();
            const setCookie = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")];
            const refreshToken = extractCookie(setCookie, "refreshToken");
            assert.ok(refreshToken, "refreshToken cookie");
            return { accessToken: body.accessToken, refreshToken };
        };

        const aliceSession = await signIn("alice");
        const bobSession = await signIn("bob");

        // --- Tạo cuộc gọi video 1-1 bằng REST ---
        const startRes = await fetch(`${backendURL}/api/calls/start`, {
            method: "POST",
            headers: { Authorization: `Bearer ${aliceSession.accessToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({ conversationId: conversation._id.toString(), type: "video" }),
        });

        assert.equal(startRes.status, 201, "start call");
        const call = (await startRes.json()).call;
        const callId = call._id;

        // --- Browser 2 context, fake media, chromium=msedge ---
        const launchArgs = [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
            "--autoplay-policy=no-user-gesture-required",
            "--mute-audio",
        ];

        browser = await chromium.launch({ channel: "msedge", headless: true, args: launchArgs });

        const addSession = async (context, refreshToken) => {
            await context.addCookies([{
                name: "refreshToken",
                value: refreshToken,
                url: backendURL,
                httpOnly: true,
                sameSite: "Lax",
            }]);
        };

        contextA = await browser.newContext();
        contextB = await browser.newContext();
        await contextA.addInitScript(instrumentation);
        await contextB.addInitScript(instrumentation);
        await addSession(contextA, aliceSession.refreshToken);
        await addSession(contextB, bobSession.refreshToken);

        const pageA = await contextA.newPage();
        const pageB = await contextB.newPage();

        pageA.on("console", (msg) => msg.type() === "error" && console.error("[A]", msg.text()));
        pageB.on("console", (msg) => msg.type() === "error" && console.error("[B]", msg.text()));

        // --- Mở 2 bên cuộc gọi ---
        await Promise.all([
            pageA.goto(`${frontendURL}/call?callId=${callId}&direction=outgoing&type=video`, { waitUntil: "domcontentloaded" }),
            pageB.goto(`${frontendURL}/call?callId=${callId}&direction=incoming&autoJoin=1&type=video`, { waitUntil: "domcontentloaded" }),
        ]);

        const connectedExpr = `window.__pcs && window.__pcs.some(pc => pc.connectionState === "connected")`;
        await pageA.waitForFunction(connectedExpr, null, { timeout: 45000 });
        await pageB.waitForFunction(connectedExpr, null, { timeout: 45000 });

        await pageA.waitForFunction(`window.__tracks && window.__tracks.length > 0`, null, { timeout: 15000 });
        await pageB.waitForFunction(`window.__tracks && window.__tracks.length > 0`, null, { timeout: 15000 });

        const statsA = await pageA.evaluate(async () => {
            const pc = window.__pcs[window.__pcs.length - 1];
            const stats = await pc.getStats();

            const local = new Map();
            const remote = new Map();
            stats.forEach((report) => {
                if (report.type === "local-candidate") local.set(report.id, report.candidateType);
                if (report.type === "remote-candidate") remote.set(report.id, report.candidateType);
            });

            const pairs = [];
            const localTypes = [];
            const remoteTypes = [];
            stats.forEach((report) => {
                if (report.type === "local-candidate") localTypes.push(report.candidateType);
                if (report.type === "remote-candidate") remoteTypes.push(report.candidateType);

                if (report.type === "candidate-pair" && report.state === "succeeded") {
                    pairs.push({
                        localCandidateType: local.get(report.localCandidateId) ?? null,
                        remoteCandidateType: remote.get(report.remoteCandidateId) ?? null,
                        nominated: report.nominated,
                    });
                }
            });

            return { pairs, localTypes, remoteTypes, connectionState: pc.connectionState, iceConnectionState: pc.iceConnectionState };
        });

        console.log("[A] PC:", JSON.stringify(statsA));
        console.log("[A] tracks:", JSON.stringify(await pageA.evaluate(() => window.__tracks)));
        console.log("[B] tracks:", JSON.stringify(await pageB.evaluate(() => window.__tracks)));

        const relayUsed = statsA.localTypes.includes("relay") || statsA.remoteTypes.includes("relay");
        console.log(`ICE relay candidate dùng: ${relayUsed}`);

        console.log("\nE2E WebRTC PASS — 2 peer connected + remote track nhận được ở cả 2 bên");
    } finally {
        await contextA?.close().catch(() => {});
        await contextB?.close().catch(() => {});
        await browser?.close().catch(() => {});
        vite?.kill();
        if (server) await new Promise((r) => server.close(r));
        await mongoose.disconnect().catch(() => {});
        await mongod.stop();
    }
}

main().catch((error) => {
    console.error("\nE2E WebRTC FAILED:", error);
    process.exit(1);
});
