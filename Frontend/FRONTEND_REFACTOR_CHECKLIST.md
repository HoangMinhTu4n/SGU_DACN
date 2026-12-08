# Frontend Refactor Checklist

Nguồn: `docs/FRONTEND_HANDOFF.md` (2026-12-06, `HEAD = f77405a`) + khảo sát `Frontend/src` ngày 2026-12-07.

## 0. Nguyên tắc & phạm vi

- [ ] Chủ yếu chỉ tạo/sửa file trong `Frontend/`. **Không đụng** `Backend/src/**`, `docs/*`, migration, checklist backend. Ngoại lệ được cấp riêng: `.github/workflows/frontend-check.yml` (bước test CI).
- [x] Commit/push chia nhỏ PR stacked; commit + PR description tiếng Việt; không commit Backend.
- [ ] Không "sửa client theo hướng phá contract" (§1). Khi contract có vẻ sai → ghi chú lại, không đổi shape.
- [ ] Mỗi batch xong chạy: `npm run lint` → `npm run build` → `npm test` (sau khi có script, §2).
- [ ] Thứ tự đề xuất: **F0 (hạ tầng) → A (pagination) → B (force-logout) → D (dọn nợ)**. A/B độc lập nhưng cùng đụng `useChatStore`/`useSocketStore`, nên làm A trước B để giảm conflict.

| Batch | Việc | File chính | Rủi ro |
|---|---|---|---|
| F0 | Test runner + lint/ts config | `package.json`, `eslint.config.js`, CI | Thấp |
| A | B2.3 phân trang hội thoại | `chatService`, `useChatStore`, 2 list UI | Trung bình (call sites) |
| B | B1.4 force-logout | `useSocketStore`, `useAuthStore`, `useCallSession` | Trung bình (realtime) |
| C | B0.7 TURN credential | **Không làm** (external/infra) | — |
| D | Dọn nợ cấu trúc/code | `useCallSession`, `useSocketStore`, rename | Cao → làm cuối, từng PR nhỏ |

---

## 1. Contract phải giữ nguyên (đọc lại trước khi sửa)

- [ ] `unreadCount: Record<userId, number>` — mỗi payload **chỉ 1 key của user nhận**. Không đổi thành `number`, không đọc key user khác, giữ nguyên khi merge/page.
  - Đụng tới: `src/shared/types/chat.ts`, `src/features/chat/store/useChatStore.ts` (`updateConversation`), `src/features/chat/socketListeners.ts`.
- [ ] Search user trả `{ user, users }` — không yêu cầu backend bỏ `users`; `user` vẫn là kết quả đầu.
  - Đụng tới: `src/features/friends/services/friendService.ts`, `src/features/friends/store/useFriendStore.ts`, `src/features/friends/components/addFriend/SearchForm.tsx`.
- [ ] `call:ended` giữ `payload._id` (giờ thêm `reason`). Luôn match theo `_id`, không thay bằng `callId`, không remove field.
  - Đụng tới: `src/features/call/socketListeners.ts`, `src/features/call/hooks/useCallSession.ts` (`handleEnded`).
- [ ] Cursor messages/calls = `createdAt|_id`; **cursor hội thoại khác**: `lastMessageAt || createdAt` + `_id`. Không tự dựng cursor từ `_id`, gửi nguyên chuỗi server trả.
  - Đụng tới: `src/features/chat/services/chatService.ts`, `src/features/chat/store/useChatStore.ts` (`fetchMessages`).

---

## 2. F0 — Hạ tầng & tooling

- [x] Thêm vào `package.json`: `"test": "vitest run"`, `"test:watch": "vitest"`; devDep `vitest`.
- [x] `npm test` chạy xanh: 4 file / 18 test (không cần jsdom — stub storage cho test store).
- [x] Test "khóa contract":
  - `chatService.fetchConversations` dùng `params` (không nối query), trả `nextCursor ?? null`.
  - Merge cursor: append + dedupe `_id` + sort newest-first + guard cursor lặp.
  - Guard `force-logout` không gửi summary sau session revoked.
- [x] Nâng ESLint lên `tseslint.configs.recommendedTypeChecked`; đã sửa 153 vi phạm (typed axios response, `no-floating-promises`, `no-misused-promises`, `no-unsafe-*`); `watch()` → `useWatch`. Còn 3 `eslint-disable exhaustive-deps` nhỏ kèm lý do.
- [x] `tsconfig.app.json`: `strict`, `noUnused*`, `exactOptionalPropertyTypes`.
- [x] CI: `.github/workflows/frontend-check.yml` đã có lint + audit + build; thêm bước `npm test`. (Sửa file ngoài `Frontend/`, không đụng backend.)
- [x] Cập nhật `README.md`: lệnh `npm test`, cấu trúc feature-first (§3), file lib mới, link checklist.

---

## 3. Cấu trúc thư mục đề xuất

### 3.1 Cấu trúc đích (feature-first, giữ alias `@/*`)

```
src/
├─ app/                      # App.tsx, router, providers, ErrorBoundary
│  ├─ App.tsx
│  ├─ router.tsx             # routes + lazy()
│  └─ ForceLogoutHandler.tsx
├─ features/
│  ├─ auth/                  # signin/signup form, Logout, ProtectedRoute, useAuthStore, authService
│  ├─ chat/                  # components/chat/*, useChatStore, chatService, chat types, pagination util
│  ├─ call/                  # useCallSession, useCallStore, callService, IncomingCallDialog, CallWindowPage
│  ├─ friends/               # addFriend/* + friendRequest/*, useFriendStore, friendService
│  └─ profile/               # profile/*, useUserStore, userService
├─ shared/
│  ├─ ui/                    # components/ui/* (shadcn — giữ nguyên tên file)
│  ├─ components/            # EmptyState, ConfirmDialog, ThemeToggle, skeleton/*
│  ├─ lib/                   # axios, logger, i18n, utils, constants, callWindow
│  └─ types/                 # user.ts + kiểu dùng chung giữa feature
└─ main.tsx, index.css
```

### 3.2 Nguyên tắc chia

- [ ] Mỗi feature tự quản **component + store + service + type**; chỉ import chéo qua `@/features/...` khi thực sự cần.
- [ ] `shared/` chỉ chứa thứ dùng ở **≥2 feature**; không đưa logic nghiệp vụ vào `shared`.
- [ ] Store vẫn có thể nằm ở feature, nhưng **tránh import vòng**: hiện `useAuthStore ↔ useChatStore`, `useSocketStore` import tất cả. Giải pháp: gọi `useXStore.getState()` trong action (đã dùng) hoặc đưa phần "đồng bộ nhiều store" vào `app/sessionSync.ts` — không import store ở top-level ngược chiều.
- [ ] Không dời cả cây trong 1 commit: mỗi batch dời **1 feature**, chạy build ngay, giữ file stub re-export nếu cần trong 1 batch chuyển tiếp.
- [x] `shared/ui/**` là primitive shadcn: **không sửa logic**, chỉ wrapper khi cần; giữ cấu hình eslint riêng hiện tại.

### 3.3 Quy ước đặt tên & file (đổi dần, không bắt buộc trong batch A/B)

| Loại | Quy ước | Hiện tại cần lưu ý |
|---|---|---|
| Component/page | `PascalCase.tsx` (`ChatPage.tsx`) | đã rename `SignInForm`, `SignUpForm`, `AppSidebar`, `NavUser`; shadcn `shared/ui/**` giữ tên thư viện |
| Hook | `useXxx.ts` | `use-mobile.ts` → `useMobile.ts` |
| Store | `useXxxStore.ts` | đã đúng |
| Service | `xxxService.ts` | đã đúng |
| Type | `xxx.ts` trong `types/` | `chat.ts`, `call.ts`, `user.ts`, `store.ts` |
| Test | `xxx.test.ts` cạnh file hoặc `__tests__/` | chưa có |
| Hằng/file logic thuần | `camelCase.ts` | `callWindow.ts`, `constants.ts`, `i18n.ts` |

- [x] Mỗi file 1 export chính; chỉ `App` + page/lazy route dùng `export default`. Type-only dùng `import type` (`verbatimModuleSyntax`).
- [ ] Component function declaration, props interface đặt ngay trên component, đặt tên `XxxProps`.

---

## 4. Cách viết code (quy ước chung)

- [x] **Service**: chỉ axios + typed return; không toast, không đụng store. `api.get(path, { params })`, không nối query string.
- [ ] **Store**: action async có `try/catch/finally`; `logger.error(context, error)`; loading riêng cho từng luồng (`convoLoading` vs `convoLoadingMore`, `messagesLoading`); `reset()` phải clear **mọi** field phân trang mới.
- [x] **Store → realtime**: `new-message` dùng `addConvo` khi conversation mới; `updateConversation` cho conversation đã tải; không `fetchConversations()` làm mất page.
- [x] **Không đọc router trong store**: không `window.location.pathname`; dùng `ChatState.isChatActive`, `activeConversationId`, hoặc truyền qua `useLocation`.
- [ ] **Component**: chỉ render + local UI state; business logic vào hook/store. Event handler đặt `handleXxx`; JSX text đưa vào `lib/i18n.ts` dần (đã có dictionary; không regex nhận diện summary trong UI — dùng `callMessageIds`).
- [ ] **Socket payload**: định nghĩa type union có `reason?: string`, luôn giữ `_id`; mọi listener có cleanup (`disconnectSocket()` đã `removeAllListeners()` — không đăng ký listener mới ở `App.tsx`).
- [x] **Cursor server là nguồn duy nhất**: không tự tạo Cursor từ `_id`, không parse lại cursor để "sửa"; guard khi server trả cursor lặp.
- [ ] **Error/UX**: toast thất bại có ngữ cảnh; skeleton cho lần đầu, spinner/inline cho "xem thêm"; empty state dùng `EmptyState`.
- [ ] **Bảo mật**: secret chỉ ở `.env.local` (git-ignored); không commit `VITE_TURN_*` thật; TURN credential xem §5 — **không implement trong đợt này**.
- [ ] **Performance**: giữ lazy route + `manualChunks` emoji; memo selector cho danh sách; cân nhắc virtualization khi danh sách hội thoại dài.
- [ ] **Comment**: chỉ comment "tại sao" (guard, contract, thứ tự sort), không comment "làm gì" hiển nhiên; TODO phải có owner/điều kiện.

---

## 5. Batch A — B2.3: phân trang `/api/conversations`

### 5.1 Backend đã expose (không tự dựng lại)

- `GET /api/conversations`, optional `limit` (clamp 1–100, default backend 20) + `cursor = <ISO>|<24hex>`.
- Response `{ conversations, nextCursor }`; `nextCursor = null` khi hết. Không truyền params → trả tất cả (backward compat).
- Cursor hội thoại lấy từ `lastMessageAt || createdAt` (khác messages/calls). Bộ lục strictly older, tie-break `createdAt` rồi `_id`.
- Cursor sai → backend coi như page đầu → **frontend phải guard chống lặp vô hạn**.

### 5.2 Checklist sửa

- [x] **Type** — `src/shared/types/chat.ts`: `nextCursor?`, `ConversationPageResponse` (normalize null), `FetchConversationsArgs`.
- [x] **Service** — `src/features/chat/services/chatService.ts`: `api.get("/conversations", { params })`, param chỉ khi khác `undefined`, normalize `nextCursor ?? null`; không args → không query. Đồng thời sửa `fetchMessages` bỏ nối query string.
- [x] **Store fields** — `src/features/chat/store/useChatStore.ts`: `conversationCursor`, `conversationsHasMore`, `convoLoadingMore`; `reset()` clear cả 3.
- [x] **Store logic** — `fetchConversations(args = {})`: reset/append, dedupe `_id`, sort newest-first theo `lastMessageAt || createdAt`, dừng khi `nextCursor === null`, guard cursor lặp, loading riêng.
- [x] **Type chung** — `src/shared/types/store.ts`: chữ ký `fetchConversations(args?: FetchConversationsArgs)`.
- [x] **Call sites** — mặc định `reset: true` giữ nguyên; `useSocketStore.ts` đổi `fetchConversations()` sang `addConvo()` khi nhận conversation mới.
- [x] **UI** — component dùng chung `LoadMoreConversations.tsx`, gắn vào `DirectMessageList`/`GroupChatList`, disable khi loading, ẩn khi `!hasMore`.
- [x] **Test** — service params; merge append/dedupe/sort; cursor lặp.

### 5.3 Definition of done

- [x] Không params → đủ danh sách, shape `unreadCount` không đổi; unit store test.
- [x] `limit + cursor` → nối thêm, không duplicate, sort đúng; unit store test.
- [x] Hết trang → ẩn "xem thêm"; cursor lặp không infinite loop; unit store test.
- [x] `npm run lint`, `npm run build`, `npm test` xanh.
- [x] Verify curl 3 cases (default / `limit=2` / `limit=2&cursor=<nextCursor>`) trên backend local + MongoMemoryServer + token test; shape + nextCursor + no duplicate + `unreadCount`.

---

## 6. Batch B — B1.4: lắng nghe `force-logout`

### 6.1 Backend đã emit

- `signOut`: emit `call:ended` kèm `reason: "force-logout"` → `force-logout` `{ reason: "signed-out" }` → `disconnectSockets(true)` **ngay sau emit**. Tìm theo keyword, số dòng có thể lệch.

### 6.2 Checklist sửa

- [x] **Listener** — `src/app/store/useSocketStore.ts`, sau block `call:ended`: `socket.on("force-logout", () => …)`. Không đăng ký ở `App.tsx`.
- [x] **Handler đồng bộ** — `useAuthStore.triggerForceLogout()`: `clearState()` (đã gọi `useChatStore.reset()` + clear incoming call), set cờ `forceLoggedOut` **sau** clearState; không await, không gọi `/auth/sign-out`.
- [x] **Redirect** — `src/features/auth/components/ForceLogoutHandler.tsx` đọc cờ, `useNavigate("/signin", { replace: true })`, render trong `<BrowserRouter>` ở `App.tsx`. Cờ chặn event lặp/multi-tab.
- [x] **Call window** — `src/features/call/hooks/useCallSession.ts`: payload `{ _id?, reason? }`; `reason === "force-logout"` → bỏ qua `getCallDetail()`/`sendCallSummaryMessage()`, set `infoMessage` + `cleanupMedia()`; vẫn so `payload._id`.
- [x] **Không đổi** shape `unreadCount` và `call:ended._id`.
- [x] **Test** — guard bỏ qua summary; `triggerForceLogout` clear store, dọn call, không gọi REST, event lặp không xử lý lại.

### 6.3 Definition of done

- [x] `force-logout` listener + `triggerForceLogout` clear state; test không gọi REST, event lặp không xử lý lại. (Phần tab live xem verify.)
- [x] Call `call:ended` match `_id`; `reason === "force-logout"` bỏ qua `getCallDetail()`/`sendCallSummaryMessage()`; test guard.
- [x] Backend test `call:ended` reason `force-logout` cho peer trước khi disconnect + full Backend 32 test.
- [x] `npm run lint`, `npm run build`, `npm test` xanh.
- [x] Local socket test: 2 socket cùng user + peer nhận event; call `_id`; `call:ended.reason="force-logout"`. Frontend no-summary verified unit test; console multi-tab browser verify ngoài harness.

---

## 7. Batch C — B0.7 TURN credential (⛔ không implement)

- [ ] Không sửa `.env*`, không ghi secret thật vào file nào, không đụng `useCallSession.ts` phần `getIceServers()` vì lý do TURN.
- [ ] Chỉ ghi chú bàn giao: rotate/revoke credential cũ; `git rm --cached Frontend/.env.development`; backend phát credential TTL (`GET /api/calls/turn-credentials`). Làm ở phiên/infra riêng.

---

## 8. Batch D — Dọn nợ (làm cuối, từng PR nhỏ)

- [x] `useCallSession.ts`: 977 → **540 dòng**. Tách `features/call/hooks/useCallSignaling.ts` (**242 dòng**, effect signaling + handler); `features/call/utils/iceServers.ts`, `callMedia.ts`, `callSummary.ts`. Contract `_id`/`reason` giữ nguyên.
- [x] Pagination thuần nằm ở `src/shared/lib/conversationPagination.ts` (đổi tên từ `utils/` khi dời `shared/`), có unit test.
- [x] `useSocketStore.ts`: 258 → **~65 dòng**; listener gom vào `features/{auth,call,chat,friends}/socketListeners.ts`, `connectSocket()` chỉ đăng ký. Listener `force-logout` nằm ở `features/auth/socketListeners.ts`.
- [x] `chatService.fetchMessages` dùng `params`; không nối query string.
- [x] Bỏ `window.location.pathname` khỏi store: `ChatState.isChatActive` do `ChatPage` bật/tắt; socket listener chat đọc cờ này.
- [x] Warning `watch()` của react-hook-form đã thay bằng `useWatch`. `npm run lint` không còn problem nào.
- [x] Dời cây thư mục feature-first (`app/`, `features/`, `shared/`), 106 file, alias `@/*` giữ nguyên; `components.json` + eslint override cập nhật. `use-mobile.ts` → `shared/hooks/useMobile.ts`.
- [x] Cập nhật `README.md` + checklist này với trạng thái mới.

**Quyết định quirks (thêm batch này)**
- [x] Nút "Xem thêm": `lastPageTypeHint` (type item cuối page); `LoadMoreConversations type=...` chỉ hiện ở danh sách đúng.
- [x] Cursor lặp: `parseConversationCursor` (format `<ISO>|<24hex>`); `isRepeatedCursor`; `isCursorIgnored` (server trả page đầu bất chấp cursor); pre-flight chặn cursor sai.
- [x] `addConvo`: `sortConversationsNewestFirst`; trước đó số test 13 → nay 18.

---

## 9. DoD chung trước khi bàn giao

- [x] `git diff --name-only` chỉ có đường dẫn `Frontend/` + `.github/workflows/frontend-check.yml` (CI test); `Backend/` sạch.
- [x] `npm ci --legacy-peer-deps` → `npm run lint` → `npm run build` → `npm test` đều xanh.
- [x] Curl 3 case pagination confirm shape/nextCursor như handoff §6 trên local MongoMemoryServer.
- [x] Local socket test 2 tab/socket logout + call; Frontend handler test không gọi summary. Browser console + Frontend multi-tab UI verify khi có app live.
- [x] Commit/push chia nhỏ PR stacked; commit + PR description tiếng Việt.
