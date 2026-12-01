# Checklist deploy tự động

Chi tiết từng bước xem [`infra/README.md`](./README.md). Tick dần từ trên xuống;
chuyển sang nhóm tiếp theo khi nhóm trước xong.

## A. Chuẩn bị repo (làm 1 lần)

- [ ] Đã merge `infra/` và `.github/workflows/*` vào `master`.
- [ ] `Frontend/.env.production` **không còn được track** (`git ls-files Frontend/.env.production` → không có kết quả).
- [ ] `Frontend/.env.production.example` vẫn được track; file thật chỉ tồn tại locally (nếu cần).
- [ ] TURN credential cũ (nếu từng commit trong history) đã **rotate** tại Metered.
- [ ] `README.md` gốc đã có mục link sang `infra/README.md`.

## B. GitHub Secrets và Variables

Settings → Secrets and variables → Actions.

- [ ] Secret `RENDER_DEPLOY_HOOK_URL` = Deploy Hook của service Render (dạng `https://api.render.com/deploy/srv-...`).
- [ ] Secret `VERCEL_TOKEN` (token Vercel có quyền với project).
- [ ] Secret `VERCEL_ORG_ID`.
- [ ] Secret `VERCEL_PROJECT_ID`.
- [ ] Variable `BACKEND_HEALTH_URL` = `https://sgu-dacn-backend.onrender.com/health` (tuỳ chọn).
- [ ] Variable `FRONTEND_PRODUCTION_URL` = URL Vercel production (để bước verify cuối có tác dụng).
- [ ] Không paste secret vào issue/PR/log; hook URL chỉ nằm trong GitHub Secrets.

## C. Render (backend)

- [ ] Service `sgu-dacn-backend` tồn tại, Root Directory = `Backend`, Node 24.
- [ ] Build command: `npm ci --legacy-peer-deps`.
- [ ] Start command: `npm start`.
- [ ] Health Check Path: `/health`.
- [ ] **Auto Deploy = OFF** (GitHub Action là nguồn deploy duy nhất).
- [ ] Env `NODE_ENV=production`.
- [ ] Env `CLIENT_URL` = domain Vercel production, khớp chính xác (không slash cuối).
- [ ] Env `MONGODB_CONNECTION_STRING` (Atlas, IP whitelist cho phép Render).
- [ ] Env `ACCESS_TOKEN_SECRET` (chuỗi random ≥ 32 byte).
- [ ] Env `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- [ ] Env `MONGODB_TRANSACTIONS=true` (Atlas/replica set); `GROUP_ADMIN_ONLY=false`.
- [ ] `REDIS_URL` để trống (1 instance); `PORT` không set tay.
- [ ] (Tuỳ chọn) `infra/render.yaml` đúng nếu cần tạo lại service từ Blueprint.

## D. Vercel (frontend)

- [ ] Project Vercel trỏ đúng repo GitHub, **Root Directory = `Frontend`**.
- [ ] Framework Preset = Vite, Node 24, output `dist`.
- [ ] `Frontend/vercel.json` (SPA rewrite) vẫn nằm trong repo.
- [ ] Production env đầy đủ: `VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_TURN_*`.
- [ ] Preview env đầy đủ (có thể để trống TURN) theo `infra/env/frontend.preview.example`.
- [ ] Đã lấy `orgId` / `projectId` từ `.vercel/project.json` hoặc Project Settings → điền vào Secrets.
- [ ] `VITE_*` **không** được commit trong repo (kể cả credential TURN).

## E. Nghiệm thu lần đầu (chạy tay trước khi tin auto)

- [ ] Actions → `Backend tests` → Run workflow → **pass** (test + audit).
- [ ] Actions → `Deploy backend (Render production)` → Run workflow → **pass**.
- [ ] Log bước verify in `[backend] ... OK` với `status=ok mongo=true`.
- [ ] Truy cập `https://sgu-dacn-backend.onrender.com/health` bằng browser → thấy JSON ok.
- [ ] Actions → `Deploy frontend (Vercel production)` → Run workflow → **pass**.
- [ ] Step "Verify URL production" in `[frontend] OK`.
- [ ] Mở URL Vercel production: giao diện tải, không 404 khi refresh `/call` (SPA rewrite).
- [ ] Đăng nhập thật → gửi tin nhắn 2 tab → reconnect socket → gọi video thử.
- [ ] Actions → `Preview frontend (Vercel develop)` → Run workflow → **pass**, có preview URL.
- [ ] Chỉ review UI trên preview (đã chấp nhận giới hạn CORS — xem README mục 5).

## F. Kiểm tra tự động hoá

- [ ] Push 1 commit chỉ đổi `Frontend/` lên `develop` → preview workflow chạy, deploy workflow **không** chạy.
- [ ] Push 1 commit chỉ đổi `Backend/` lên `master` → deploy-backend chạy, deploy-frontend **không** chạy.
- [ ] Cố tình làm test backend fail trên 1 branch → deploy-backend **không** gọi deploy hook.
- [ ] Deploy cùng lúc 2 commit production → `concurrency` giữ bản trước chạy xong.

## G. Thao tác hằng ngày / rollback

- [ ] Mỗi release: CI xanh → merge `develop` → `master` → 2 workflow production tự chạy.
- [ ] Theo dõi log Render nếu `/health` timeout (cold start, sai env Mongo).
- [ ] Rollback backend: Render → Deployments → Redeploy bản cũ.
- [ ] Rollback frontend: Vercel → Deployments → Promote to Production bản cũ.
- [ ] Sau rollback, chạy lại `verify-deploy.mjs` để chắc hệ thống healthy.
