#!/usr/bin/env node
// Đợi backend Render khỏe lại sau deploy (/health must be status=ok & mongo=true),
// sau đó tuỳ chọn kiểm tra thêm URL frontend.

const HEALTH_URL = process.env.BACKEND_HEALTH_URL || "https://sgu-dacn-backend.onrender.com/health";
const FRONTEND_URL = process.env.FRONTEND_URL || "";
const SKIP_BACKEND = process.env.SKIP_BACKEND_VERIFY === "1";
const TIMEOUT_MS = Number(process.env.VERIFY_TIMEOUT_MS || 10 * 60 * 1000);
const INTERVAL_MS = Number(process.env.VERIFY_INTERVAL_MS || 15 * 1000);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const checkBackend = async () => {
    const response = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) {
        return { ok: false, detail: `HTTP ${response.status}` };
    }

    const data = await response.json();
    return {
        ok: data?.status === "ok" && data?.mongo === true,
        detail: `status=${data?.status} mongo=${data?.mongo}`,
    };
};

const checkFrontend = async () => {
    const response = await fetch(FRONTEND_URL, { signal: AbortSignal.timeout(5000) });
    return { ok: response.ok, detail: `HTTP ${response.status}` };
};

if (!SKIP_BACKEND) {
    const deadline = Date.now() + TIMEOUT_MS;
    let attempt = 0;
    let healthy = false;

    console.log(`Đợi backend: ${HEALTH_URL} (timeout ${TIMEOUT_MS / 1000}s)...`);

    while (Date.now() < deadline) {
        attempt += 1;
        try {
            const result = await checkBackend();
            console.log(`[backend] lần ${attempt}: ${result.ok ? "OK" : "chưa sẵn sàng"} - ${result.detail}`);
            if (result.ok) {
                healthy = true;
                break;
            }
        } catch (error) {
            console.log(`[backend] lần ${attempt}: lỗi ${error?.message ?? error}`);
        }
        await sleep(INTERVAL_MS);
    }

    if (!healthy) {
        console.error(`Backend không healthy sau ${TIMEOUT_MS / 1000}s.`);
        process.exit(1);
    }
} else {
    console.log("Bỏ qua verify backend (SKIP_BACKEND_VERIFY=1).");
}

if (FRONTEND_URL) {
    try {
        const result = await checkFrontend();
        console.log(`[frontend] ${result.ok ? "OK" : "FAILED"} - ${result.detail} (${FRONTEND_URL})`);
        if (!result.ok) {
            process.exit(1);
        }
    } catch (error) {
        console.error(`[frontend] lỗi: ${error?.message ?? error}`);
        process.exit(1);
    }
} else {
    console.warn("Không có FRONTEND_URL để verify (đặt GitHub variable FRONTEND_PRODUCTION_URL nếu muốn).");
}

console.log("Verify deploy hoàn tất.");
