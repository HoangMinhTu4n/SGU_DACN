#!/usr/bin/env node
// Kích hoạt deploy backend trên Render qua Deploy Hook.
// Được gọi bởi .github/workflows/deploy-backend.yml SAU khi CI test + audit pass.

const hookUrl = process.env.RENDER_DEPLOY_HOOK_URL;

if (!hookUrl) {
    console.error("Thiếu RENDER_DEPLOY_HOOK_URL (GitHub secret).");
    process.exit(1);
}

let url;
try {
    url = new URL(hookUrl);
} catch {
    console.error("RENDER_DEPLOY_HOOK_URL không phải URL hợp lệ.");
    process.exit(1);
}

if (url.protocol !== "https:") {
    console.error("Deploy hook phải dùng https.");
    process.exit(1);
}

try {
    // Không log hookUrl: bất kỳ ai có URL này đều trigger deploy được.
    const response = await fetch(url, { method: "POST" });
    const body = (await response.text()).slice(0, 500);

    if (!response.ok) {
        console.error(`Render deploy hook trả HTTP ${response.status}: ${body}`);
        process.exit(1);
    }

    console.log(`Render deploy hook đã kích hoạt (HTTP ${response.status}).`);
    if (body) {
        console.log(`Phản hồi: ${body}`);
    }
} catch (error) {
    console.error("Không gọi được Render deploy hook:", error?.message ?? error);
    process.exit(1);
}
