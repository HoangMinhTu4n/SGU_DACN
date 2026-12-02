# Backend Refactor Checklist (sau review 2026-12-01)

Nguồn: review kiến trúc的全 repo (`Frontend`, `Backend`, `infra`). File này **chỉ cho phần Backend**.

## Nguyên tắc

- **Không commit / không push.** Chỉ thay đổi working tree.
- Giữ nguyên contract response hiện tại: `unreadCount` là `Record<userId, number>` nhưng mỗi payload chỉ chứa key của user nhận; search user trả cả `user` lẫn `users`; `call:ended` giữ `_id`.
- Mỗi hạng mục có `verify` cụ thể. Chạy lại `npm test` sau mỗi batch.
- Hạng mục thuộc **infra / credential ngoài repo** được giữ lại để làm riêng, không tự động implement ở đây.

---

## P0 — Ổn định production / scale ngang

| ID | Trạng thái | Việc cần làm | Ref | Verify | Rủi ro khi làm |
|---|---|---|---|---|---|
| B0.1 | [x] | Tạo `src/config/index.js`: đọc + validate env một lần; expose cấu hình dùng chung (CORS origins, cookie, trust proxy, rate limits, call timeout, upload, transactions, group admin). `assertConfig()` fail-fast chỉ ở production. | `server.js:1-2`, 20 chỗ `process.env` | `npm test` + khởi động server thiếu secret ở `NODE_ENV=production` phải fail | Import ordering: mọi entrypoint phải import config trước khi dùng |
| B0.2 | [x] | `app.set("trust proxy", ...)` cấu hình được bằng env; rate limiter lấy key từ `req.user` khi có, fallback `req.ip`. Chuyển limiter `/friends/requests` vào route sau `protectedRoute` để có user. | `app.js:30-60`, `rateLimiter.js:24,51` | Test rate limit vẫn pass; test giả `X-Forwarded-For` không bypass | Set sai số hop → attacker giả header |
| B0.3 | [x] | Dọn state socket: `reachableUsers` **merge** thay vì ghi đè sau async init; xóa `authorizedRooms`/`reachableUsers` khi `leave-conversation`, `call:leave-room`, và khi call kết thúc (`call:room-closed`). Validate payload `call:signal` (`type` whitelist, kích thước `data`). | `socket/index.js:100-123,138,161,201,214-257` | Regression test "signal sau join-room" + test mới "rời room rồi không signal được" | Có thể rớt tín hiệu hợp lệ nếu invalidate quá sớm → chạy regression cũ |
| B0.4 | [x] | `/health` trả **503** khi `mongoose.connection.readyState !== 1`. | `app.js:62-64`, `verify-deploy.mjs:19-22` | Test mock readyState=0 → 503; readyState=1 → 200 | Deploy fail trong lúc DB restart ngắn → verifier đã retry 10p |
| B0.5 | [x] | Graceful shutdown: `io.close()` trước `server.close`, clear interval call-timeout, đóng DB/Redis, xử lý `unhandledRejection`/`uncaughtException`, `server.on("error")`. | `server.js:21-33`, `callTimeout.js:60-90` | `npm test` + inspect code path; không test auto restart được | Deploy chậm hơn; client phải reconnect |
| B0.6 | [x] | Distributed lock call-timeout: release bằng Lua compare-and-del thay vì GET rồi DEL; interval có `stopCallTimeoutJob()`. | `callTimeout.js:37-58,60-90` | Review code; test unit Lua nếu thêm được | Redis unavailable → vẫn chạy mọi instance (đã ghi chú) |
| B0.7 | [~] | Rotate TURN credential + gỡ `Frontend/.env.development` khỏi git + phát credential ngắn hạn từ backend thay vì `VITE_*`. | ngoài repo / frontend | — | **Không implement trong đợt này** (thao tác external + frontend) |
| B0.8 | [~] | **Phase 2:** `@socket.io/redis-adapter` (pub/sub riêng), presence `online-users` cluster-wide qua `io.fetchSockets`, đóng adapter khi shutdown. Sticky session + pin commit deploy + `environment: production` (hạ tầng) chưa. | | Redis adapter cho Socket.IO + sticky session; pin commit SHA khi deploy; `environment: production` + required reviewer. | `package.json`, `.github/workflows` | — | **Không implement trong đợt này** (cần cài dependency + đổi hạ tầng) |

---

## P1 — Index, config, auth, dữ liệu

| ID | Trạng thái | Việc cần làm | Ref | Verify | Rủi ro khi làm |
|---|---|---|---|---|---|
| B1.1 | [x] | Index mới: `Message {conversationId:1, createdAt:-1, _id:-1}` (bỏ single-field thừa); `Call.roomId` unique + `{status:1, createdAt:-1}`; `FriendRequest.key` unique sparse; bỏ index `{from:1}` thừa, `{callId:1}` thừa. | `Message.js:8,51`, `Call.js:42-45`, `FriendRequest.js:22-26`, `CallParticipant.js:33` | `npm test` (Mongoose tạo index không conflict); `migrate:check` | DB thật có `roomId`/pair trùng → build unique fail → phải backfill dọn trước |
| B1.2 | [x] | FriendRequest dùng `key = min:max` (deterministic) chặn A→B và B→A concurrent; `sent`/`receiver` lấy theo `_id` vừa tạo. Backfill key trong `scripts/migrate.js` + detect duplicate. | `friendController.js:30-64`, `migrate.js` | Test mới: 2 request chiều ngược chỉ 1 được tạo | Lời mời chéo cũ có thể trùng key → migration phải báo và bỏ qua |
| B1.3 | [x] | Sửa bypass authorization: `setAllowedFriendIds` phải tính **bạn của các member hiện tại** thay vì copy `req.body.memberIds`. | `friendMiddleware.js:10-15,71-73`, `conversationRoute.js:11` | Test mới: user lạ không vào được nhóm; bạn của member vào được | Truy vấn thêm khi thêm member; cần đúng `conversationId` từ params |
| B1.4 | [x] | Gom JWT verify thành `verifyAccessToken()` dùng chung REST + socket; `signOut` emit `force-logout` + disconnect socket của user; socket handler `force-logout` dọn state. | `authMiddleware.js`, `socketMiddleware.js`, `authController.js:138-160` | Test logout + socket disconnect | User đang call bị ngắt → emit `call:ended` trước |
| B1.5 | [x] | `withMongoTransaction()` **không chạy lại `work`** khi unsupported; throw lỗi cấu hình rõ ràng. Giữ compensation do caller. | `transaction.js:3-30` | Test unit helper (flag false/true) | Caller phải tự xử lý nếu bật flag trên standalone |
| B1.6 | [x] | Thống nhất `unreadCount`: `persistMessageToConversation` dùng **atomic `$inc`** + `$set` thay vì read-modify-write `conversation.save()`; `markAsSeen` reset qua dotted `$set`; sanitize vẫn trả key riêng. Đã verify dotted `$set` trên Map không tạo key literal; test `markAsSeen` reset unread. | `messageHelper.js`, `messageController.js`, `ConversationController.js:282,328` | Test mới `markAsSeen reset unreadCount` + đo thật trên mongod-memory-server | `conversation.save()` vẫn còn ở `recallMessage`; migration dọn key literal cũ nếu có (ghi chú) |
| B1.7 | [x] | Validation dùng chung: `isStrictObjectId` (24 hex) + `pairKey`, `parseCursor`/`buildCursor` gom về `utils/validate.js`, `Message.content` maxlength 4000 + trả 400, whitelist signal type/size. | `validate.js`, `ConversationController.js:13-25`, `callController.js:14-26` | `npm test` + test invalid signal | Không đổi shape response |
| B1.8 | [x] | Fix `sendFriendRequest` trả request sai khi user có nhiều request (dùng `_id` vừa create). | `friendController.js:58-64` | Test với 2 request cùng user | — |
| B1.9 | [x] | Central error handling: `errorHandler` có `next(error)` khi `headersSent`; thêm `utils/asyncHandler.js`. Còn lại: bỏ try/catch trùng ở controller theo từng domain + thống nhất message 500. | 36 chỗ try/catch, `errorMiddleware.js:9-11` | `npm test`; message 500 thống nhất | Diff lớn → làm từng domain, giữ status code (defer P2 B1.9-full) |

---

## P2 — Refactor sâu (defer, cần PR riêng)

| ID | Trạng thái | Việc | Lý do defer |
|---|---|---|---|
| B2.1 | [ ] | Service layer thật (`AuthService`, `MessageService`, `CallService`, `ConversationService`) + DI cho `io`/Cloudinary | Diff lớn, dễ break 21 test; nên tách từng domain |
| B2.2 | [~] | **Phase 2:** `ConversationController.js`→`conversationController.js`. `Call.ConversationId`→`conversationId` dual-read alias (virtual + `conversationId ?? ConversationId`); **không rename field DB** (không migration) — chưa `$rename`. | Cần migration field + giữ socket payload |
| B2.3 | [ ] | `/conversations` pagination cursor thay sort JS; `getCallHistory` aggregate `$lookup` thay N+1 | Đổi contract → cần phối hợp frontend |
| B2.4 | [x] | **Phase 2 đã làm:** `src/libs/logger.js` structured JSON (level, ts, pid, requestId, redaction secret) không dependency; `requestId` middleware + `AsyncLocalStorage`; `X-Request-Id`; chuyển `console.*`→`logger` ở `socket`, `errorMiddleware`, `db`, `callTimeout`; test. Còn lại ~50 `console.error` ở controller → `logger`. | Cần thống nhất log pipeline; không còn pino cần thiết |
| B2.5 | [ ] | Tách `unreadCount`/`lastReadAt` sang `ConversationMember`; archive Message theo TTL/partition | Migration dữ liệu lớn, dual-write |
| B2.6 | [ ] | E2E WebRTC + coverage threshold vào CI | Cần runner có browser + TURN an toàn |

---

## Verification chung (chạy sau mỗi batch)

```bash
cd Backend
npm test                    # 26 test (7 file) hiện tại + test mới
node scripts/migrate.js     # dry-run, không ghi
node --check src/server.js  # và các file vừa sửa
npm audit --omit=dev --audit-level=high
```

## Ghi chú đã xác nhận

- `npm test`: 21/21 pass trước khi refactor → **26/26 (7 file) sau khi implement**.
- `npm audit --omit=dev --audit-level=high`: 0 vulnerability.
- `node scripts/migrate.js` (dry-run): chạy OK, thêm backfill `FriendRequest.key`.
- Fail-fast `assertConfig()` ở production: verify bằng process test (thiếu secret → throw).
- `npm run lint` (Frontend): 0 error, 1 warning `watch()` — không phải backend.
- Không có file nào được commit/push trong đợt này.
