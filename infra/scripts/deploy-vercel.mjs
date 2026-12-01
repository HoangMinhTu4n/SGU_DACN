#!/usr/bin/env node
// Pull env -> build -> deploy lên Vercel bằng CLI, từ GỐC repo.
// Project Vercel đã set Root Directory = Frontend => chạy CLI trong Frontend/ sẽ bị
// ghép thành Frontend/Frontend và deploy fail.
// VERCEL_ENVIRONMENT=production|preview (mặc định production).
// Token/org/project được truyền qua env nên không lộ trong command line/log.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const frontendDir = path.join(repoRoot, "Frontend");

const envName = process.env.VERCEL_ENVIRONMENT || "production";
const isProduction = envName === "production";
const cliVersion = process.env.VERCEL_CLI_VERSION || "68.0.0";
const token = process.env.VERCEL_TOKEN;
const orgId = process.env.VERCEL_ORG_ID;
const projectId = process.env.VERCEL_PROJECT_ID;

for (const [name, value] of Object.entries({
    VERCEL_TOKEN: token,
    VERCEL_ORG_ID: orgId,
    VERCEL_PROJECT_ID: projectId,
})) {
    if (!value) {
        console.error(`Thiếu ${name} (GitHub secret).`);
        process.exit(1);
    }
}

if (!["production", "preview"].includes(envName)) {
    console.error("VERCEL_ENVIRONMENT chỉ nhận 'production' hoặc 'preview'.");
    process.exit(1);
}

if (!existsSync(path.join(frontendDir, "package.json"))) {
    console.error(`Không tìm thấy Frontend/package.json tại ${frontendDir}.`);
    process.exit(1);
}

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const cliArgs = ["--yes", `vercel@${cliVersion}`];
const cliEnv = {
    ...process.env,
    VERCEL_TOKEN: token,
    VERCEL_ORG_ID: orgId,
    VERCEL_PROJECT_ID: projectId,
};

const run = (args) => {
    console.log(`> ${npx} ${[...cliArgs, ...args].join(" ")}`);
    const result = spawnSync(npx, [...cliArgs, ...args], {
        cwd: repoRoot,
        stdio: "inherit",
        env: cliEnv,
    });

    if (result.error) {
        console.error(result.error.message);
        process.exit(1);
    }
    if (result.status !== 0) {
        console.error(`Lệnh Vercel thất bại với mã ${result.status ?? 1}.`);
        process.exit(result.status ?? 1);
    }
};

console.log(`Deploy Vercel [${envName}] từ gốc repo ${repoRoot} (Root Directory = Frontend theo project settings)`);

// Kéo env đã khai báo trên Vercel dashboard xuống .env.<environment>.local (đã gitignore).
run(["pull", "--yes", "--environment", envName]);
run(["build", ...(isProduction ? ["--prod"] : [])]);
run(["deploy", "--prebuilt", "--yes", ...(isProduction ? ["--prod"] : [])]);

console.log(`Deploy Vercel [${envName}] hoàn tất.`);
