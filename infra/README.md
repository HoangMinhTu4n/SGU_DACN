# Hạ tầng deploy tự động (infra)

Backend deploy trên **Render**, frontend deploy trên **Vercel**, điều phối bởi **GitHub Actions**.
Mọi deploy đều bị chặn bởi bước kiểm tra (test/audit hoặc lint/build). Không deploy khi CI đỏ.

> Checklist thiết lập 1 lần: [`infra/CHECKLIST.md`](./CHECKLIST.md)

## 1. Luồng deploy

```
push master (Backend/**, infra/**)  →  ci-test.yml (npm test + npm audit)
                                    →  deploy-render.mjs (POST Deploy Hook)
                                    →  verify-deploy.mjs (poll /health đến mongo:true)

push master (Frontend/**, infra/**) →  frontend-check.yml (lint + build)
                                    →  deploy-vercel.mjs (pull → build → deploy --prod)
                                    →  verify-deploy.mjs (HEAD URL production)

push develop (Frontend/**, infra/**)→  frontend-check.yml
                                    →  deploy-vercel.mjs (pull → build → deploy preview)
```

Có thể chạy tay từ GitHub UI: tab **Actions** → workflow tương ứng → **Run workflow** (`workflow_dispatch`).

| Workflow | Trigger | Gate | Kết quả |
|---|---|---|---|
| `backend-test.yml` | mọi push / PR | `ci-test.yml` | chỉ test + audit |
| `deploy-backend.yml` | push `master` + `workflow_dispatch` | `ci-test.yml` | Render production + verify `/health` |
| `deploy-frontend.yml` | push `master` + `workflow_dispatch` | `frontend-check.yml` | Vercel production + verify URL |
| `preview-frontend.yml` | push `develop` + `workflow_dispatch` | `frontend-check.yml` | Vercel preview URL |

`concurrency`: production không huỷ deploy đang chạy (`cancel-in-progress: false`); preview thì huỷ bản cũ để tiết kiệm.

## 2. Cấu trúc

```
infra/
├── README.md                       # file này
├── CHECKLIST.md                    # checklist thiết lập + nghiệm thu
├── render.yaml                     # Blueprint tham khảo/tái tạo service Render
├── env/
│   ├── backend.production.example  # danh sách env backend (set trên Render)
│   ├── frontend.production.example # env Vercel Production
│   └── frontend.preview.example    # env Vercel Preview
└── scripts/
    ├── deploy-render.mjs           # POST Deploy Hook (không log secret)
    ├── deploy-vercel.mjs           # vercel pull → build → deploy (CLI 68.0.0)
    └── verify-deploy.mjs           # poll /health + kiểm tra URL frontend
```

> Workflow không đặt trong `infra/` vì GitHub Actions chỉ đọc `.github/workflows/`.
> Các workflow ở đó chỉ gọi sang script trong `infra/`.

## 3. Thiết lập 1 lần

### 3.1. GitHub → Secrets (Settings → Secrets and variables → Actions → Secrets)

| Secret | Dùng cho | Lấy ở đâu |
|---|---|---|
| `RENDER_DEPLOY_HOOK_URL` | deploy-backend | Render → service → **Settings → Deploy Hook** |
| `VERCEL_TOKEN` | deploy/preview frontend | Vercel → Settings → Tokens (tạo token có quyền project) |
| `VERCEL_ORG_ID` | deploy/preview frontend | file `.vercel/project.json` sau `vercel link`, hoặc Vercel project Settings |
| `VERCEL_PROJECT_ID` | deploy/preview frontend | cùng file `.vercel/project.json` |

### 3.2. GitHub → Variables (tuỳ chọn nhưng nên có)

| Variable | Giá trị |
|---|---|
| `BACKEND_HEALTH_URL` | `https://sgu-dacn-backend.onrender.com/health` (để trống → script dùng giá trị này mặc định) |
| `FRONTEND_PRODUCTION_URL` | URL Vercel production, để bước verify cuối kiểm tra được |

### 3.3. Render

- Service hiện tại (`sgu-dacn-backend`) giữ nguyên; **Root Directory = `Backend`**, Runtime = Node, Node 24.
- Build: `npm ci --legacy-peer-deps`; Start: `npm start`; Health Check Path: `/health`.
- Tắt **Auto Deploy** trên Render để GitHub Action là nguồn deploy duy nhất
  (`infra/render.yaml` đã khai báo `autoDeploy: false` cho trường hợp tạo lại service).
- Điền env theo [`env/backend.production.example`](./env/backend.production.example).
  **Bắt buộc**: `NODE_ENV=production`, `CLIENT_URL` = domain Vercel production (khớp chính xác,
  không có slash cuối), `MONGODB_CONNECTION_STRING`, `ACCESS_TOKEN_SECRET`, `CLOUDINARY_*`.
- `PORT` do Render tự cấp, không set tay. `REDIS_URL. để trống nếu chạy 1 instance.
- Lấy Deploy Hook URL → đưa vào GitHub secret ở mục 3.1.

### 3.4. Vercel

- Project settings: **Root Directory = `Frontend`**, Framework Preset = Vite, Node 24.
- Production env (`VITE_API_URL`, `VITE_SOCKET_URL`, `VITE_TURN_*`) theo
  [`env/frontend.production.example`](./env/frontend.production.example).
- Preview env theo [`env/frontend.preview.example`](./env/frontend.preview.example).
- `vercel.json` đã có sẵn trong `Frontend/` (SPA rewrite) — giữ nguyên, không cần định nghĩa lại ở `infra/`.
- Script chạy CLI Vercel **từ gốc repo** (project đã set Root Directory = `Frontend`,
  chạy trong `Frontend/` sẽ bị Vercel ghép thành `Frontend/Frontend` và deploy fail).
  `vercel pull` ghi env vào `.vercel/` (đã gitignore) nên CI không cần copy env từ GitHub.

## 4. Vận hành

- **Deploy tay**: Actions → chọn workflow → Run workflow. Dùng để verify lần đầu trước khi tinh chỉnh trigger.
- **Verify backend**: `GET /health` phải trả `{"status":"ok","mongo":true}`. Render free có cold start
  ~50s nên script retry tới 10 phút (`VERIFY_TIMEOUT_MS`).
- **Rollback backend**: Render → service → **Deployments** → chọn bản cũ → **Redeploy**.
- **Rollback frontend**: Vercel → **Deployments** → bản cũ → **Promote to Production**.
- **Chạy script locally** (cần env tương ứng):
  ```bash
  node infra/scripts/verify-deploy.mjs
  SKIP_BACKEND_VERIFY=1 FRONTEND_URL=https://... node infra/scripts/verify-deploy.mjs
  ```

## 5. Giới hạn đã chấp nhận (phương án 1)

Backend đọc `CLIENT_URL` là **một origin duy nhất** (`src/app.js`, `src/socket/index.js`,
`src/middlewares/csrfMiddleware.js`). Vì vậy preview Vercel (domain khác production) **chỉ dùng để
review UI tĩnh**: request có credential và Socket.IO từ preview sẽ bị chặn CORS/CSRF.

Nếu sau này muốn preview chạy đầy đủ, sửa backend sang danh sách origin
`CLIENT_URLS` (comma-separated, fallback `CLIENT_URL`) rồi cập nhật env tương ứng.

Khác: Render free chạy 1 instance. Nếu scale nhiều instance cần `REDIS_URL` + Socket.IO Redis adapter
+ sticky session (hiện chưa có trong scope).

> **MongoDB Atlas M0 free:** không có backup/PITR + không có Atlas restore; dùng `mongodump` tay +
> restore isolated; `MONGODB_TRANSACTIONS=false`; **không làm production `$rename`/`ConversationMember`
> migration**; 512MB. **Path A.**
> **CI:** `pin action SHA` + Dependabot + `permissions` + `environment` + `npm audit` + `migrate:check` trước `migrate`;
> **không verify CI local.** `github` MCP không nhất định; dùng GitHub web / `gh`.

## 6. Xử lý sự cố nhanh

| Triệu chứng | Nguyên nhân thường gặp |
|---|---|
| Deploy backend bỏ qua CI | Sửa sai `needs: ci` hoặc chạy `workflow_dispatch` trên nhánh khác `master` |
| `/health` mãi `mongo:false` | Sai `MONGODB_CONNECTION_STRING` / IP chưa được whitelist trên Atlas |
| Đăng nhập trên production bị lỗi cookie | Thiếu `NODE_ENV=production` hoặc `CLIENT_URL` không khớp domain |
| Socket không kết nối | `CLIENT_URL` sai domain, hoặc đang mở từ preview (xem mục 5) |
| Vercel CLI báo "Project not found" | Sai `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID`, hoặc project chưa link |
| `vercel pull` không có env | Chưa khai báo env cho đúng environment (Production/Preview) trên dashboard |
