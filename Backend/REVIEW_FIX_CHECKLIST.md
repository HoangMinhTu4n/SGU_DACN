# Backend Review Fix Checklist

> ⚠️ **File cũ (review 2026-11-30), chỉ giữ làm lịch sử.** Trạng thái hiện tại xem `BACKEND_REFACTOR_CHECKLIST.md`.

Nguồn: review backend ngày 2026-11-30.  
Nguyên tắc khi đó: chỉ sửa code, không commit/push — **đã thay đổi**, các đợt sau commit atomic theo PR #27–#38.  
Contract frontend được giữ nguyên: `unreadCount` vẫn là `Record<userId, number>` nhưng mỗi payload chỉ chứa key của user nhận.

---

## 🔴 Critical

- [x] C1. Xóa log plaintext password trong `authController.js`, `friendController.js`
- [x] C2. Fix IDOR: `sendPrivateMessage` kiểm tra đúng cặp participant (`assertPrivatePair`) + sanitize ObjectId; private conversation dùng khóa deterministic
- [x] C3. Fix socket: `join-conversation`, `call:join-room`, `call:signal`, `call:media` đều có kiểm tra quyền
- [x] C4. Fix `markAsSeen`: check Participant active trước khi sửa seenby/unreadCount
- [x] C5. Fix tự gửi friend request: so sánh `from.toString() === to.toString()` + validate ObjectId

## 🟠 High

- [x] H1. `import "dotenv/config"` là dòng đầu `server.js` (Socket CORS đọc env đúng)
- [x] H2. `protectedRoute` + `socketMiddleware` dùng `jwt.verify` sync trong try/catch
- [x] H3. Refresh token: hash SHA-256 trong DB, rotate có grace 60s, cookie `path` + env-aware, revoke cả token cũ khi logout
- [x] H4. Chặn user `banned`/`inactive` ở sign-in, REST middleware và socket middleware; sign-in dùng message chung
- [x] H5. Rate limit in-memory cho `/auth/sign-in`, `/auth/refresh`, `/friends/requests` (có ghi chú cần Redis khi scale)
- [x] H6. Bỏ `email`, `phone` khỏi participant populate; `unreadCount` chỉ trả key của user hiện tại ở REST + mọi socket event
- [x] H7. Lọc `deletedAt` khi join socket room / phát tin; gửi tin mới mở lại private conversation đã xóa mềm
- [x] H8. State machine cuộc gọi: validate transition (join/leave/reject/end), timeout job 90s ringing / 5p initiated, payload `call:ended` giữ `_id`

## 🟡 Medium

- [x] M1. Private conversation dùng `key = min:max` + unique sparse index, upsert chống race
- [x] M2. Helper `validate.js` (`isObjectId`, `parseLimit`, `escapeRegex`), clamp limit 1-100, cursor compound `{createdAt,_id}`
- [x] M3. `addGroupMembers`: chỉ admin (role hoặc createdBy), validate user tồn tại, kích hoạt lại participant cũ
- [x] M4. `leaveGroup`: không xóa cứng message; giải tán bằng `Conversation.deletedAt`; transfer `role: admin`
- [x] M5. Cloudinary: xóa avatar cũ, dọn file khi insert message thất bại, xóa file khi thu hồi (thêm `Message.fileId`)
- [x] M6. Whitelist `type` tin nhắn; đổi `204 + body` sang `200/201`
- [x] M7. Sửa index `User.phone` (`unique + sparse` đúng chỗ); sort conversations sau populate
- [x] M8. `messageHelper` không nuốt lỗi; `checkGroupMembership` check `deletedAt` + sanitize `members`
- [x] M9. Global error handler + 404 handler + graceful shutdown + `/health`
- [x] M10. `searchUserByUsername` tìm prefix có escape regex (giữ cả `user` lẫn `users` trong response)
- [x] M11. `onlineUsers`: `Map<userId, Set<socketId>>` (fix multi-tab)

## 🔵 Hygiene

- [x] N1. Thêm `Backend/.env.example`
- [x] N2. Bỏ circular import `socket/index.js <-> ConversationController.js` (tách `participantService`, `conversationService`)
- [x] N3. Kiểm tra cú pháp 37 file (`node --check`), import thử toàn bộ module, smoke test helper (parseLimit, cursor, unreadCount, rate limiter)
- [x] N4. Ghi chú các hạng mục chưa làm ở dưới

## 🧪 Integration test (MongoDB thật qua mongodb-memory-server)

- [x] T1. Dev deps: `vitest`, `supertest`, `mongodb-memory-server`, `socket.io-client`; script `npm test`
- [x] T2. Refactor `src/app.js` (`configureApp()`) — `server.js` chỉ connect/listen, test import app không bị auto-listen
- [x] T3. `tests/globalSetup.js` chạy binary `mongod` thật, DB tạm, `provide('mongoUri')`
- [x] T4. `tests/setup.js`: connect Mongoose, random port, reset rate limit + `deleteMany` giữa các case (giữ index)
- [x] T5. Regression test 5 lỗi 🔴 + auth/rate-limit/call state/socket room: **14 test pass**

## 🧹 Dọn nợ tồn đọng (đợt 2)

- [x] U1. `npm audit fix`: prod **0 vulnerability** (trước: 2 critical / 5 high / 1 moderate). Còn 2 moderate chỉ ở dev `nodemon`.
- [x] U2. `scripts/migrate.js`: backfill `Conversation.key`, `Message.fileId` (parse public_id từ secure_url), check trùng `User.phone`. Chạy dry-run mặc định, `--apply` để ghi. Đã chạy thử với mongod tạm.
- [x] U3. Redis: `src/libs/redis.js` shared client theo `REDIS_URL`; rate limiter dùng Lua `INCR + PEXPIRE`, fallback memory nếu Redis lỗi; call-timeout job có distributed lock; shutdown đóng Redis.
- [x] U4. Transaction: `withMongoTransaction()` bật bằng `MONGODB_TRANSACTIONS=true`; trên standalone **throw lỗi cấu hình rõ ràng**, không chạy lại `work`. Compensation do caller xử lý. Dùng cho tạo group conversation và start call.
- [x] U5. CI: `.github/workflows/backend-test.yml` chạy `npm test` + `npm audit --omit=dev`.
- [x] U6. CSRF: `cookieOriginGuard` cho `/auth/refresh` + `/auth/sign-out`; thêm `helmet()`.
- [x] U7. Block policy: block xóa friendship + pending request; chặn gửi lời mời / thêm vào nhóm với user đã chặn. `addGroupMembers` có flag `GROUP_ADMIN_ONLY`.
- [x] U8. `call:incoming` chỉ emit cho người khác trong conversation, không emit lại cho caller.
- [x] U9. Giới hạn 10 session/user; accept friend trả thêm `requestAcceptedBy`; avatar upload có fileFilter + `returnDocument: "before"` để xóa đúng avatar cũ.
- [x] U10. Thêm 6 test mới (refresh rotate, CSRF, session cap, block, accept payload, incoming call) → **20 test pass**.
- [x] U11. Fix race WebRTC signaling: listener socket đăng ký **trước** mọi `await`; `ensureCallRoomAccess` tự join room + tự xác thực cho `call:signal`/`call:media`. Thêm regression test "emit signal ngay sau join-room" → **21 test pass**.

## 🧪 E2E automated WebRTC (thay smoke tay)

- [x] E1. `tests/e2e-webrtc.js` (`npm run test:e2e`): mongod thật tạm + backend + Vite frontend + **Microsoft Edge** headless + fake media + 2 context; seed 2 user/friendship/conversation; tạo call qua REST; mở 2 trang `/call`; verify cả hai `RTCPeerConnection.connectionState==='connected'`, nhận `track` audio+video cả 2 bên, `candidate-pair succeeded`, log `ICE relay candidate dùng`.
- [x] E1a. Không cần `npm install` thủ công nữa ở Frontend cho môi trường dev; test tự chạy Vite. Cần `Frontend/node_modules` có sẵn. `@playwright`/`playwright` cài ở Backend.
- [x] E1b. Frontend dev dependency không bắt buộc; harness dùng `node_modules/vite/bin/vite.js`.

---

## Đã verify

- `node --check` toàn bộ `src/**/*.js`, `tests/**/*.js`, `scripts/**/*.js`: OK
- `npm test`: **6 files / 21 tests passed**, không còn warning Mongoose
- `npm audit --omit=dev`: **0 vulnerability**
- `node scripts/migrate.js` chạy dry-run trên mongod tạm: OK
- `.env` đã điền đủ: Mongo Atlas kết nối OK (DB `joychat`), `ACCESS_TOKEN_SECRET` 64 hex, Cloudinary `api.ping()` → `ok`
- `git check-ignore Backend/.env` → đúng `.gitignore` (không lọt vào commit)

## Chưa làm / cần quyết định thêm

- **Cố tình để yên theo yêu cầu:** smoke tay Cloudinary upload (credential đã có, ping OK).
- **WebRTC không cần smoke tay nữa**, đã có automated E2E (xem E1).
- TURN: giá trị trong `Frontend/.env.development` đã được làm rỗng nhưng **file vẫn được track** và `useCallSession` còn dùng `VITE_TURN_*`; credential cũ vẫn nằm trong git history → cần rotate + phát credential ngắn hạn từ backend (xem B0.7 trong checklist mới).
- Chưa chạy `npm run migrate:check` trên DB `joychat` thật (script chỉ đọc, an toàn).
- `REDIS_URL` để trống → chạy single-instance; khi scale thì điền.
- `MONGODB_TRANSACTIONS=false` ở M0 (xem checklist mới); bật lại khi chạy replica set/Atlas có transaction.
- Các đợt sau đã commit/push theo PR #27–#38; xem `BACKEND_REFACTOR_CHECKLIST.md` cho trạng thái hiện tại.

---

## Tiến độ

Hoàn tất cài đặt fix. **Chưa commit, chưa push.**
