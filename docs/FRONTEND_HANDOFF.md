# Frontend Handoff — Contract backend & việc còn lại

Trạng thái chốt phạm vi ngày 19/12/2026: người dùng chỉ có một laptop; các phép nghiệm thu thực tế không tự thực hiện được đã bỏ khỏi checklist và sprint, không đánh dấu đạt. Sprint không còn mục chờ trong phạm vi đã chấp thuận; chi tiết và giới hạn bằng chứng xem [CALL_REVIEW.md](CALL_REVIEW.md).

> Tài liệu lịch sử tại ngày 06/12/2026. Trạng thái sprint và danh sách còn thiếu hiện hành nằm ở [CALL_REVIEW.md](CALL_REVIEW.md); không dùng các đề xuất hoặc trạng thái “chưa làm” bên dưới để mở lại công việc đã hoàn tất. NET-01/#73 và A11Y-01/#74 đã merge; accessibility đã được người dùng chốt hoàn thành bằng nghiệm thu bằng mắt. Các chỉ dẫn nhánh, đường dẫn và số test bên dưới phản ánh thời điểm bàn giao cũ.

Cập nhật: 2026-12-06. Người đọc: phiên làm việc tiếp theo **chỉ làm Frontend**
(`C:\MyProjects\SGU_DACN\Frontend`). Mọi path ở dưới là tương đối từ gốc repo,
kèm số dòng tại thời điểm viết (`HEAD = f77405a`).

> ⚠️ Nguyên tắc: **không sửa Backend**, không commit/push. Backend đã xong phần của mình;
> ba mục còn lại nằm ở Frontend hoặc hạ tầng.

---

## 1. Context / trạng thái hiện tại

- Branch hiện tại: `backend/phase-2a-safe`; `HEAD = f77405a5fd8e...` **trùng** `origin/develop`
  (`git rev-list --left-right --count origin/develop...HEAD` → `0 0`). Lúc khảo sát working tree
  sạch; trong lúc viết có phiên Backend khác chỉnh sửa song song → **số dòng Backend (nhất là
  `authController.js`) có thể lệch vài dòng**; hãy tìm theo keyword (`force-logout`, `nextCursor`)
  nếu không khớp. Không đụng vào các file đó.
- **PR #39** (`1187588`, *backend phase-2a safe, pagination + E2E CI + fix gap*) và
  **PR #40** (`f77405a`, *migrate batch/resume cho Atlas M0*) đã merge vào `develop`.
- Backend `npm test` chạy lại ngày 2026-12-06: **8 file / 29 test passed** tại thời điểm khảo sát
  (`cd Backend && npm test`; có thể tăng lên do phiên Backend thêm test song song).
  Checklist backend: `Backend/BACKEND_REFACTOR_CHECKLIST.md:71-78` —
  B0.1–B0.6, B1.1–B1.9 xong; migration #40 đã apply trên Atlas M0 (`0` document cần update,
  chạy lại vẫn `0`).
- Các item backend đã đóng nhưng **có phần Frontend chưa làm**: B2.3 (pagination hội thoại),
  B1.4 (`force-logout` listener), B0.7 (TURN credential — external/infra).
- Frontend `package.json:6-11` **chưa có script `test`** (chỉ `dev`, `build`, `lint`, `preview`).
  Lệnh `npm test` ở mục §6 sẽ **lỗi `Missing script: test`** cho đến khi thêm script + test runner.

---

## 2. API contract phải giữ nguyên (không "sửa" phía client theo hướng phá contract)

Nguồn: `Backend/BACKEND_REFACTOR_CHECKLIST.md:8`, `Backend/REVIEW_FIX_CHECKLIST.md:7,26,28,41`.

| Contract | Backend (nguồn) | Frontend (hiện tại) | Lưu ý khi làm việc |
|---|---|---|---|
| `unreadCount` là `Record<userId, number>`, **mỗi payload chỉ chứa key của user nhận** | `Backend/src/utils/messageHelper.js` (`emitNewMessage`, `sanitizeConversationForUser`); `Backend/src/controllers/conversationController.js`; `Backend/src/controllers/messageController.js` (dùng helper). Từ B2.5 nguồn đọc là collection `ConversationMember`, nhưng shape trả về không đổi; thêm field `lastReadAt`. | `Frontend/src/types/chat.ts:40`; `Frontend/src/stores/useChatStore.ts:354-371`; `Frontend/src/stores/useSocketStore.ts:50-76` | Không đổi thành `number`, không đọc key của user khác. Khi merge/page hội thoại phải giữ nguyên shape này. |
| Search user trả **cả** `user` **lẫn** `users` | `Backend/src/controllers/userController.js:31-48` — `return res.json({ user: user[0] ?? null, users: user })` (dòng 47) | `Frontend/src/services/friendService.ts:4-7` chỉ đọc `res.data.user`; `useFriendStore.ts:14-25`; `components/addFriend/SearchForm.tsx` | Đừng yêu cầu backend bỏ `users`. Nếu sau này hiển thị gợi ý prefix, dùng `users`; `user` vẫn là kết quả đầu. |
| `call:ended` **giữ `_id`** (và giờ có thêm `reason`) | `Backend/src/utils/socketEvents.js:4-16`; `Backend/src/controllers/authController.js` (khối `signOut`, tìm `reason: "force-logout"`) | `Frontend/src/stores/useSocketStore.ts:154-159`; `Frontend/src/hooks/useCallSession.ts:871-884` (so `payload._id` dòng 872), đăng ký dòng 900 | Luôn match theo `payload._id`, không dùng `callId` thay thế. Không remove field `_id`. |
| Cursor REST đã dùng ở messages/calls | `conversationController.js:218-254`, `callController.js:357-400` (`buildCursor` = `createdAt|_id`, `validate.js:46`) | `chatService.ts:17-21`, `useChatStore.ts:49-99` | Hội thoại **khác**: cursor lấy từ `lastMessageAt || createdAt` (`conversationController.js:200`) — xem §3. |

---

## 3. Task A — B2.3: phân trang `/api/conversations` (Frontend)

### 3.1 Backend đã expose chính xác gì

- Route: `Backend/src/routes/conversationRoute.js:8` → `GET /api/conversations`
  (prefix `Backend/src/app.js:80`).
- Controller: `Backend/src/controllers/conversationController.js:120-208`
  (`getConversations`).
- Query:
  - `limit` — optional, **chỉ parse khi có query param**: dòng 181
    `req.query.limit === undefined ? null : parseLimit(req.query.limit, 20, { min: 1, max: 100 })`.
    `parseLimit` ở `Backend/src/utils/validate.js:15-22` (clamp 1–100).
  - `cursor` — optional, dòng 182 `parseCursor(req.query.cursor)`;
    `Backend/src/utils/validate.js:26-44`.
- **Format cursor của backend: `<ISO date>|<objectId>`**
  - Parse: tách tại ký tự `|` đầu tiên (`validate.js:32`), `new Date(phần trước)`, phần sau
    phải đúng **24 hex** (`isStrictObjectId`, `validate.js:7,39`). Cursor không hợp lệ →
    **null (bị bỏ qua, coi như page đầu)** — frontend phải có guard chống lặp vô hạn.
  - Sinh cursor cho hội thoại: `conversationController.js:200`
    ```js
    nextCursor = `${new Date(last.lastMessageAt || last.createdAt || 0).toISOString()}|${last._id.toString()}`;
    ```
    ⚠️ Dùng `lastMessageAt`, **không phải `createdAt`** như `buildCursor()` (`validate.js:46`)
    của messages/calls. Không tự dựng lại cursor từ `_id`; hãy gửi nguyên chuỗi server trả.
- Thứ tự: newest-first theo `lastMessageAt || createdAt`, tie-break `createdAt` rồi `_id`
  (`conversationController.js:174-177`). Bộ lọc cursor lấy **strictly older**:
  `itemDate < cursorKey || (itemDate === cursorKey && _id < cursorId)` (dòng 186-194).
- Response: `res.status(200).json({ conversations: results, nextCursor })` (dòng 207).
  `nextCursor = null` khi hết trang.
- **Backward compat:** không truyền `limit`/`cursor` → trả **tất cả** hội thoại và
  `nextCursor: null` (dòng 179-181, 196-207). Frontend hiện tại vẫn chạy nguyên.
- Lưu ý: truyền `cursor` mà **không** truyền `limit` → backend lọc cũ hơn nhưng vẫn trả hết,
  `nextCursor` vẫn `null`. Khi dùng cursor luôn gửi kèm `limit`.

### 3.2 Frontend hiện đang fetch ở đâu

| Vị trí | Dòng | Hiện trạng |
|---|---|---|
| `Frontend/src/services/chatService.ts` | `12-15` | `fetchConversations()` → `api.get("/conversations")`, **không query**, trả `res.data`. (Tham chiếu pattern messages phân trang ở `17-21`.) |
| `Frontend/src/types/chat.ts` | `45-47` | `ConversationResponse` chỉ có `{ conversations }`, **chưa có `nextCursor`**. |
| `Frontend/src/stores/useChatStore.ts` | `39-48` | `fetchConversations()` chỉ lấy `{ conversations }` rồi **thay toàn bộ** mảng; `convoLoading` bật/tắt. |
| `Frontend/src/types/store.ts` | `34-51` | `ChatState.fetchConversations: () => Promise<void>`. |
| Call sites (sẽ bị ảnh hưởng nếu đổi语义 reset/append) | `src/stores/useAuthStore.ts:61` (sau sign-in), `src/stores/useSocketStore.ts:56` (`new-message` cho conv chưa có), `src/stores/useUserStore.ts:21,36` (đổi avatar/profile) | Tất cả gọi `fetchConversations()` không args. |
| UI danh sách | `src/components/chat/DirectMessageList.tsx:9`, `GroupChatList.tsx:9`, `src/pages/ChatPage.tsx:6-17` | Đọc `conversations` từ store; chưa có "xem thêm". |
| Pattern infinite scroll có sẵn | `src/components/chat/ChatWindowBody.tsx:94-122` | Dùng `react-infinite-scroll-component`, `hasMore`/`next` — có thể áp dụng cho danh sách hội thoại. |

### 3.3 Các bước đề xuất

1. **Type** — `Frontend/src/types/chat.ts:45-47`: thêm `nextCursor?: string | null` vào
   `ConversationResponse`; optional thêm `interface FetchConversationsArgs { limit?: number; cursor?: string; reset?: boolean }`.
2. **Service** — `chatService.ts:12-15`: nhận args, dùng `api.get("/conversations", { params })`
   (axios tự encode `|`, `:`; **không** nối chuỗi cursor thủ công). Chỉ đưa `limit`/`cursor`
   vào `params` khi khác `undefined`. Trả `{ conversations, nextCursor: res.data.nextCursor ?? null }`.
   Giữ overload không args → vẫn gọi không query (backward compat).
3. **Store** — `useChatStore.ts:18-48, 465`: thêm `conversationCursor: string | null`,
   `conversationsHasMore: boolean`, `convoLoadingMore: boolean`; cập nhật `reset()` (`29-38`)
   để clear các field này. `fetchConversations(args = {})`:
   - `reset !== false` (mặc định) → thay mảng như hiện tại, lưu `nextCursor`, `hasMore = !!nextCursor`;
   - `reset === false` → append, **dedupe theo `_id`** (xem `updateConversation` dòng 265-274),
     sort lại newest-first theo `lastMessageAt || createdAt` khớp backend;
   - dừng khi `nextCursor === null`; guard nếu server trả cursor **lặp lại** (parse cursor hỏng) →
     coi như hết trang để không fetch vô hạn;
   - set `convoLoadingMore` riêng, không dùng chung `convoLoading` (tránh nháy skeleton).
4. **Giữ call sites cũ an toàn** — `useAuthStore.ts:61`, `useSocketStore.ts:56`,
   `useUserStore.ts:21,36`: để mặc định `reset: true`, hoặc đổi có chủ đích sang append khi
   realtime `new-group`/`new-message` mang conversation mới (tránh xóa các page đã tải).
   Cân nhắc dùng `updateConversation`/`addConvo` thay vì fetch lại toàn bộ ở `useSocketStore.ts:56`.
5. **UI** — thêm nút "Xem thêm" hoặc `InfiniteScroll` vào `DirectMessageList.tsx` /
   `GroupChatList.tsx` (hoặc `app-sidebar.tsx`) gọi `fetchConversations({ reset: false, cursor, limit: 20 })`;
   `hasMore` từ store; disable khi đang load.
6. **Type chung** — cập nhật chữ ký `fetchConversations` trong `types/store.ts:51`.

### 3.4 Definition of done — B2.3

- [ ] `GET /api/conversations` không params vẫn trả đủ danh sách; UI không regressions.
- [ ] Có `limit` + `cursor`: danh sách nối thêm, không duplicate, sort đúng newest-first.
- [ ] `nextCursor === null` → ẩn nút "xem thêm"/`hasMore = false`; cursor lặp không gây infinite loop.
- [ ] Payload `unreadCount` vẫn `Record<userId, number>` với 1 key (contract §2).
- [ ] `npm run lint`, `npm run build`, `npm test` xanh (xem §5 về `npm test`).
- [ ] Verify thủ công bằng curl ở §5 với 3 trường hợp: default / `limit=2` / `limit=2&cursor=<nextCursor>`.

---

## 4. Task B — B1.4: lắng nghe `force-logout`

### 4.1 Backend đã emit gì

- `Backend/src/controllers/authController.js`, hàm `signOut` (tìm theo keyword; số dòng thay đổi
  do phiên Backend song song — tại thời điểm đọc: hàm bắt đầu ~140, `reason` ~161,
  emit `force-logout` ~166, disconnect ~167):
  - tìm các call active, emit `call:ended` kèm `reason: "force-logout"` **trước** khi disconnect;
  - `io.to(room).emit("force-logout", { reason: "signed-out" })`;
  - `io.in(room).disconnectSockets(true)` — **disconnect ngay sau emit**.
- `Backend/src/utils/socketEvents.js:4-16`: `emitCallEnded` emit `call:ended` tới room conversation
  (payload vẫn có `_id`) và `call:room-closed` tới room call.
- Checklist: `Backend/BACKEND_REFACTOR_CHECKLIST.md:36` — *"Frontend listener `force-logout` chưa (backend disconnect đã đủ)"*.

### 4.2 Frontend hiện tại

- `Frontend/src/stores/useSocketStore.ts:32-246` đăng ký nhiều listener nhưng **không có**
  `socket.on("force-logout", ...)`. Listener `call:ended` ở dòng `154-159` chỉ clear incoming call.
- `disconnectSocket()` (`useSocketStore.ts:250-257`) gọi `removeAllListeners()` → listener mới
  sẽ tự được dọn, không leak.
- `Frontend/src/hooks/useCallSession.ts:871-884`: `handleEnded(payload: { _id?: string })`
  **bỏ qua `reason`**, vẫn `getCallDetail()` + `sendCallSummaryMessage()` (dòng 878); đăng ký
  `call:ended` ở dòng `900`, cleanup dòng `904-914`.
- Luồng logout hiện tại: `Logout.tsx:12-20` → `useAuthStore.signOut()` (`useAuthStore.ts:73-82`)
  → `authService.signOut()` (`authService.ts:23-25`) → `clearState()` (`useAuthStore.ts:22-33`).

### 4.3 Các bước đề xuất

1. **Đăng ký listener** trong `Frontend/src/stores/useSocketStore.ts` ngay sau block `call:ended`
   (sau dòng 159), trong `connectSocket()`:
   ```ts
   socket.on("force-logout", (_: { reason?: string }) => { /* xem bước 2 */ });
   ```
   Không cần đăng ký lại ở `App.tsx` (effect ở `App.tsx:27-33` connect/disconnect theo `isAuthenticated`).
2. **Xử lý phía client (khôngawait, không gọi REST)**: vì server disconnect ngay sau emit,
   handler phải đồng bộ: gọi `useAuthStore.getState().clearState()` (`useAuthStore.ts:22-33`),
   `useChatStore.getState().reset()` (`useChatStore.ts:29-38`), clear `useCallStore`/
   incoming call; set cờ `forceLoggedOut` (guard multi-tab/trùng event).
   **Không** gọi lại `/auth/sign-out` (session đã bị xóa ở backend).
3. **Redirect**: store không có router. Chọn **một** trong hai:
   - (khuyên dùng) component `Frontend/src/components/auth/ForceLogoutHandler.tsx` đọc cờ từ
     store, dùng `useNavigate("/signin")`; render trong `App.tsx:45-59` (bên trong `<BrowserRouter>`),
     hoặc trong `ProtectedRoute.tsx`;
   - hoặc lưu cờ trong `useAuthStore` rồi check ở `ProtectedRoute.tsx` (pattern hiện tại ở
     `ProtectedRoute` đọc `getState()` sau await).
4. **Sửa call window** — `useCallSession.ts:871-884`: mở rộng payload thành
   `{ _id?: string; reason?: string }`; khi `reason === "force-logout"` thì **bỏ qua**
   `sendCallSummaryMessage()` (tránh REST call bằng token/session đã revoked), chỉ set
   `infoMessage` phù hợp rồi cleanup media (`cleanupMedia` dòng 441-465, effect dòng 590-594).
   Vẫn so khớp `payload._id` (dòng 872) — contract §2.
5. **Không đổi** contract `unreadCount`/`call:ended` (_id) ở §2.

### 4.4 Definition of done — B1.4

- [ ] Khi user A đăng xuất, mọi tab/socket còn sống của A nhận `force-logout`, clear state và
      về `/signin` mà không cần reload/thêm request.
- [ ] Peer đang gọi với A nhận `call:ended` có `_id` + `reason: "force-logout"`; UI call đóng,
      **không** gửi tin nhắn summary từ phía A sau logout.
- [ ] Không còn lỗi console do `disconnectSockets(true)`; multi-tab không redirect chồng chéo.
- [ ] `npm run lint`, `npm run build`, `npm test` xanh.

---

## 5. Task C — B0.7: TURN credential (external/infra — **không implement**)

- `Frontend/.env.development` **đang được git track** (`git ls-files Frontend/.env.development`),
  dòng `9-11`: `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL`.
- `Frontend/src/hooks/useCallSession.ts:17-50` đọc 3 biến đó ở dòng `27-29` và đưa vào
  `new RTCPeerConnection({ iceServers: getIceServers() })` (dòng `326-328`). Giá trị username/
  credential hiện để trống nhưng **credential cũ vẫn nằm trong git history**.
- `VITE_*` bị nhúng thẳng vào bundle → **không thể giữ secret tĩnh ở đây**. Xem
  `Frontend/README.md` (mục "Biến môi trường") và `Frontend/.env.example` (placeholder).
- Việc cần làm (ngoài repo này, phối hợp infra/backend):
  1. **Rotate/revoke** credential TURN cũ tại provider.
  2. Coordinated change: `git rm --cached Frontend/.env.development` + ignore file, đưa cấu hình
     vào `.env.local` (đã ignore); cân nhắc dọn history nếu credential từng lộ.
  3. Backend phát **credential ngắn hạn** (REST endpoint có TTL, ví dụ
     `GET /api/calls/turn-credentials` trả `{ urls, username, credential, expiresAt }`);
     Frontend gọi và refresh trước mỗi cuộc gọi thay vì dùng `VITE_TURN_*`.
- ⛔ Không tự làm trong đợt này, không ghi giá trị secret thật vào bất kỳ file nào.
- Definition of done (bên ngoài): credential cũ bị revoke; không còn secret TURN trong file track;
  có endpoint backend trả credential có hạn; `useCallSession.ts:17-50` dùng endpoint đó.

---

## 6. Lệnh verify & trạng thái đã biết

```bash
# Backend — đã chạy lại 2026-12-06: 8 files / 29 tests passed
cd C:\MyProjects\SGU_DACN\Backend
npm test                              # vitest run tests → 29/29
node scripts/migrate.js               # dry-run, không ghi
npm audit --omit=dev --audit-level=high

# Frontend — chạy sau mỗi batch của task A/B
cd C:\MyProjects\SGU_DACN\Frontend
npm ci --legacy-peer-deps             # @emoji-mart/react peer React ≤18
npm run lint                          # hiện: 0 error (có vài warning exhaustive-deps)
npm run build                         # tsc -b && vite build
npm test                              # ⚠️ hiện CHƯA có script; cần thêm "test": "vitest run" (+ devDep vitest)
```

Kiểm tra pagination thủ công (giả sử backend chạy ở `http://localhost:5001`, đã có access token):

```bash
# 1) backward compat: trả tất cả, nextCursor = null
curl -s -H "Authorization: Bearer <TOKEN>" http://localhost:5001/api/conversations

# 2) page đầu
curl -s -H "Authorization: Bearer <TOKEN>" "http://localhost:5001/api/conversations?limit=2"

# 3) page tiếp theo — dán NGUYÊN chuỗi nextCursor từ (2) vào cursor (có dấu '|')
curl -s -G -H "Authorization: Bearer <TOKEN>" http://localhost:5001/api/conversations \
  --data-urlencode "limit=2" \
  --data-urlencode "cursor=<ISO date>|<24-hex objectId>"
```

Tiêu chí confirm: (2) trả đúng 2 conv + `nextCursor` dạng `<ISO>|<24hex>`; (3) trả các conv
**cũ hơn**, không trùng page (2), `nextCursor` tiến tiếp hoặc `null`; (1) không đổi shape so với trước.

---

## 7. Nhắc lại cho phiên sau

- Chỉ tạo/sửa file trong `Frontend/`; **không đụng** `Backend/src/**`, checklist, migration.
- Không commit/push; dùng commit atomic tiếng Việt nếu được yêu cầu ở phiên sau.
- Nếu cần thêm unit test cho store/service, thêm script `test` + `vitest` vào `Frontend/package.json:6-11`
  trước khi dùng lệnh `npm test` ở §6.
