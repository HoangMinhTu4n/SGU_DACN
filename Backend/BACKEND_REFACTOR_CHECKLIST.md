# Backend Refactor Checklist (sau review 2026-12-01)

Nguồn: review kiến trúc toàn repo (`Frontend`, `Backend`, `infra`). File này **chỉ cho phần Backend**.

## Nguyên tắc

- Commit atomic tiếng Việt + PR nhỏ target `develop`; nhiều PR đã merge. Không phải “không commit/push”.
- Giữ nguyên contract response hiện tại: `unreadCount` là `Record<userId, number>` nhưng mỗi payload chỉ chứa key của user nhận; search user trả cả `user` lẫn `users`; `call:ended` giữ `_id`.
- Mỗi hạng mục có `verify` cụ thể. Chạy lại `npm test` sau mỗi batch.
- Hạng mục thuộc **infra / credential ngoài repo** được giữ lại để làm riêng, không tự động implement ở đây.

---

## P0 — Ổn định production / scale ngang

| ID | Trạng thái | Việc cần làm | Ref | Verify | Rủi ro khi làm |
|---|---|---|---|---|---|
| B0.1 | [x] | `src/config/index.js`: đọc + validate env một lần; expose cấu hình dùng chung (CORS origins, cookie, trust proxy, rate limits, call timeout, upload, transactions, group admin, `LOG_LEVEL`). `assertConfig()` fail-fast chỉ ở production. `server.js` import `dotenv/config` trước logger/config; `src` không còn đọc `process.env` trực tiếp (script entrypoint vẫn tự đọc). | `server.js:1-4`, `config/index.js`, 20 chỗ `process.env` cũ | `npm test` + khởi động server thiếu secret ở `NODE_ENV=production` phải fail | Import ordering: mọi entrypoint phải import config trước khi dùng |
| B0.2 | [x] | `app.set("trust proxy", ...)` cấu hình được bằng env; rate limiter lấy key từ `req.user` khi có, fallback `req.ip`. Chuyển limiter `/friends/requests` vào route sau `protectedRoute` để có user. | `app.js:30-60`, `rateLimiter.js:24,51` | Test rate limit vẫn pass; test giả `X-Forwarded-For` không bypass | Set sai số hop → attacker giả header |
| B0.3 | [x] | Dọn state socket: `reachableUsers` **merge** thay vì ghi đè sau async init; `leave-conversation`, `call:leave-room`, `call:room-closed` đều xóa room và **recompute `reachableUsers`** (có generation guard) để thu hồi grant fallback. Validate payload `call:signal` (`type` whitelist, kích thước `data`). | `socket/index.js:104-134,136-159,230-289,353-370`, `utils/socketEvents.js:17-19` | Regression "signal sau join-room", "type không hợp lệ", và test "rời room rồi không signal"; backend tự thu hồi cache local khi emit `call:room-closed` | Instance khác (Redis adapter) vẫn cần client emit lại/reconnect; chạy regression cũ |
| B0.4 | [x] | `/health` trả **503** khi `mongoose.connection.readyState !== 1`. | `app.js:62-64`, `verify-deploy.mjs:19-22` | Test mock readyState=0 → 503; readyState=1 → 200 | Deploy fail trong lúc DB restart ngắn → verifier đã retry 10p |
| B0.5 | [x] | Graceful shutdown: `io.close()` trước `server.close`, clear interval call-timeout, đóng DB/Redis; cả `unhandledRejection` lẫn `uncaughtException` đều log rồi gọi `shutdown()`; `server.on("error")`. | `server.js:20-75`, `callTimeout.js:60-90` | `npm test` + inspect code path; không test auto restart được | Deploy chậm hơn; client phải reconnect |
| B0.6 | [x] | Distributed lock call-timeout: release bằng Lua compare-and-del thay vì GET rồi DEL; interval có `stopCallTimeoutJob()`. | `callTimeout.js:37-58,60-90` | Review code; test unit Lua nếu thêm được | Redis unavailable → vẫn chạy mọi instance (đã ghi chú) |
| B0.7 | [~] | Rotate TURN credential + gỡ `Frontend/.env.development` khỏi git + phát credential ngắn hạn từ backend thay vì `VITE_*`. | ngoài repo / frontend | — | **Không implement trong đợt này** (thao tác external + frontend) |
| B0.8 | [~] | `@socket.io/redis-adapter`, presence cluster, `REDIS_URL`, `environment: production`, **pin commit deploy**. **Còn:** sticky session, `REDIS_URL` production, tạo GitHub Environment, pin action SHA, backup. | | Redis adapter cho Socket.IO + sticky session; pin commit SHA khi deploy; `environment: production` + required reviewer. | `package.json`, `.github/workflows` | — | **Không implement trong đợt này** (cần cài dependency + đổi hạ tầng) |

---

## P1 — Index, config, auth, dữ liệu

| ID | Trạng thái | Việc cần làm | Ref | Verify | Rủi ro khi làm |
|---|---|---|---|---|---|
| B1.1 | [x] | Index mới: `Message {conversationId:1, createdAt:-1, _id:-1}` (bỏ single-field thừa); `Call.roomId` unique + `{status:1, createdAt:-1}`; `FriendRequest.key` unique sparse; bỏ index `{callId:1}` thừa. **Giữ** `{from:1}` vì `getFriendRequests` vẫn query theo `from`. | `Message.js:8,51`, `Call.js:42-45`, `FriendRequest.js:22-27`, `friendService.js:106-110`, `CallParticipant.js:33` | `npm test` (Mongoose tạo index không conflict); `migrate:check` | DB thật có `roomId`/pair trùng → build unique fail → phải backfill dọn trước |
| B1.2 | [x] | FriendRequest dùng `key = min:max` (deterministic) chặn A→B và B→A concurrent; `sent`/`receiver` lấy theo `_id` vừa tạo. Backfill key trong `scripts/migrate.js` + detect duplicate. | `friendController.js:30-64`, `migrate.js` | Test mới: 2 request chiều ngược chỉ 1 được tạo | Lời mời chéo cũ có thể trùng key → migration phải báo và bỏ qua |
| B1.3 | [x] | Sửa bypass authorization: `setAllowedFriendIds` phải tính **bạn của các member hiện tại** thay vì copy `req.body.memberIds`. | `friendMiddleware.js:10-15,71-73`, `conversationRoute.js:11` | Test mới: user lạ không vào được nhóm; bạn của member vào được | Truy vấn thêm khi thêm member; cần đúng `conversationId` từ params |
| B1.4 | [x] | Gom JWT verify thành `verifyAccessToken()` dùng chung REST + socket; `signOut` emit `call:ended` (kèm `reason: force-logout`) cho mọi call active của user, rồi emit `force-logout` + `io.in(room).disconnectSockets(true)`. **Frontend** listener `force-logout` chưa (backend disconnect đã đủ). | `authMiddleware.js`, `socketMiddleware.js`, `authController.js:129-179`, `socketEvents.js` | Test logout + socket disconnect + test mới "sign-out báo `call:ended` cho peer" | Peer nhận `call:ended` nhưng DB vẫn để timeout job kết thúc call (tránh double cleanup) |
| B1.5 | [x] | `withMongoTransaction()` **không chạy lại `work`** khi unsupported; throw lỗi cấu hình rõ ràng. Giữ compensation do caller. | `transaction.js:3-30` | Test unit helper (flag false/true) | Caller phải tự xử lý nếu bật flag trên standalone |
| B1.6 | [x] | Thống nhất `unreadCount`: `persistMessageToConversation` dùng **atomic `$inc`** + `$set` thay vì read-modify-write `conversation.save()`; `markAsSeen` reset qua dotted `$set`; sanitize vẫn trả key riêng. Đã verify dotted `$set` trên Map không tạo key literal; test `markAsSeen` reset unread. | `messageHelper.js`, `messageController.js`, `conversationController.js:282,328` | Test mới `markAsSeen reset unreadCount` + đo thật trên mongod-memory-server | `recallMessage` nay atomic (`messageService`, không `conversation.save()`); `scripts/migrate.js` đã có bước dọn key literal (chạy trên M0 được) |
| B1.7 | [x] | Validation dùng chung: `isStrictObjectId` (24 hex) + `pairKey`, `parseCursor`/`buildCursor` gom về `utils/validate.js`, `Message.content` maxlength 4000 + trả 400, whitelist signal type/size. | `validate.js`, `conversationController.js:13-25`, `callController.js:14-26` | `npm test` + test invalid signal | Không đổi shape response |
| B1.8 | [x] | Fix `sendFriendRequest` trả request sai khi user có nhiều request (dùng `_id` vừa create). | `friendController.js:58-64` | Test với 2 request cùng user | — |
| B1.9 | [x] | Central error handling: `AppError`+`asyncHandler` **mọi controller** + `friendMiddleware`; `next(error)` khi headersSent; 500 thống nhất; không log 4xx AppError. | `libs/errors.js`, `utils/asyncHandler.js`, `errorMiddleware.js` | `npm test` 32/32 | Đã xong P1; P2 service đã tách |


---

## P2 — Refactor sâu (defer, cần PR riêng)

| ID | Trạng thái | Việc | Lý do defer |
|---|---|---|---|
| B2.1 | [x] | Services: `conversationService`,`participantService`,`friendService`,`callService`,`messageService`, **`authService`**. `AppError`+`asyncHandler`. DI `io`/Cloudinary qua `src/libs/runtime.js` — controller không import trực tiếp socket/cloudinary. | Đã tách từng domain; 32 test |
| B2.2 | [x] | Thống nhất tên `conversationController.js`. Dual-read `getCallConversationId(call)` (`conversationId ?? ConversationId`) dùng ở mọi chỗ đọc của `callController` + `socketEvents`. **Cố tình không `$rename` DB** (giữ contract/socket payload). | Field DB vẫn `ConversationId` — đã quyết định không migration |
| B2.3 | [~] | Backend xong: `/conversations` sort ở DB + `limit+cursor+nextCursor` (mặc định trả tất cả); `getCallHistory` dùng `$lookup` participants + sort/cursor ở DB. **Còn:** frontend dùng pagination — xem `docs/FRONTEND_HANDOFF.md`. | contract an toàn |
| B2.4 | [x] | structured JSON logger + requestId + redaction; **0 `console.*` trong src**; `LOG_LEVEL` lấy qua `config` (sau `dotenv/config`). | không còn pino cần thiết |
| B2.5 | [x] | `ConversationMember` là nguồn đọc duy nhất cho `unreadCount`/`lastReadAt` (`sanitizeConversationForUser`, `emitNewMessage`, `GET /conversations`). Ngừng ghi `Conversation.unreadCount` map; backfill idempotent trong `scripts/migrate.js`. Archive Message theo partition tháng sang `MessageArchive`, TTL tùy chọn: `scripts/archive-messages.js` (`npm run archive:messages`, `--apply`, `--older-than-days`, `--ttl-days`, `--limit`, `--from-id`, M0 không transaction). Map cũ vẫn giữ read-only cho data legacy. | Contract vẫn là 1 key/user |
| B2.6 | [x] | `.github/workflows/e2e-webrtc.yml` (`npm test` + `npm run test:e2e`, Playwright/msedge, **no TURN thật**) đã verify CI xanh. Coverage V8 + threshold trong `vitest.config.js`, chạy ở `ci-test.yml` qua `npm run test:coverage`. | Đã pin target `msedge` |

---

## Verification chung (chạy sau mỗi batch)

```bash
cd Backend
npm test                    # 32 test (8 file) hiện tại + test mới
npm run test:coverage       # V8 coverage, threshold trong vitest.config.js
node scripts/migrate.js     # dry-run, không ghi
node --check src/server.js  # và các file vừa sửa
npm audit --omit=dev --audit-level=high
```

## Ghi chú đã xác nhận

- `npm test`: 21/21 trước → **32/32 (8 file)**.
- `npm audit --omit=dev --audit-level=high`: **0** backend + frontend.
- `node scripts/migrate.js` (dry-run): chạy OK, thêm backfill `FriendRequest.key`.
- Fail-fast `assertConfig()` ở production: verify bằng process test (thiếu secret → throw).
- `npm run lint` (Frontend): 0 error, 1 warning `watch()` — không phải backend.
- Commit atomic tiếng Việt + PR nhỏ; `MONGODB_TRANSACTIONS=false` M0; backup M0 manual.
- Review 2026-12-05: đã sửa import `dotenv` trước logger, gom `LOG_LEVEL`/`REDIS_URL`/`MONGODB_CONNECTION_STRING` qua `config`, recompute `reachableUsers` khi rời room call, emit `call:ended` trước force-logout; `npm test` vẫn 32/32.
- 2026-12-06: `scripts/migrate.js` chuyển sang batch/resume/checkpoint, thêm dọn key `unreadCount` literal + backfill `ConversationMember` (idempotent, không transaction — chạy được M0). Đã chạy dry-run + apply trên Atlas M0: **0 cần cập nhật**; chạy lại lần 2 vẫn 0; `npm test` 32/32.
- 2026-12-06 (batch 2): xong B2.1 (`authService` + DI runtime), B2.2 (dual-read callController), phần backend B2.3 (`$lookup`/sort DB), B2.6 coverage (statements 56.68 / branches 42.88 / functions 62.98 / lines 57.34 — đều qua threshold), B0.3 test + tự thu hồi cache local, B0.5 shutdown. `npm test` 32/32, `npm run test:coverage` xanh.
- 2026-12-06 (batch 3, B2.5 xong): read/write hoàn toàn sang `ConversationMember`; không ghi `Conversation.unreadCount` nữa; archive `MessageArchive` theo partition + TTL (`scripts/archive-messages.js`). `npm test` 32/32; coverage statements 56.25 / branches 42.81 / functions 62.58 / lines 56.80.
- Frontend còn pagination + listener `force-logout`/`call:ended`: xem `docs/FRONTEND_HANDOFF.md` để mở session riêng.
