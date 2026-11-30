# Frontend Review — Fix Checklist

Worktree: `frontend-review-fixes` (tách từ `main` để sửa review frontend).
Nguồn review: React 19 + Vite 7 + TS 5.9 + Zustand 5 + Tailwind 4.

Trạng thái: `[x]` = đã sửa trong worktree này, `[ ]` = còn lại.
Kiểm tra: `npm run build` ✅, `npm run lint` ✅ (0 error, 3 warning còn lại).

> Cài dependency dùng `npm ci --legacy-peer-deps`: `@emoji-mart/react@1.1.1` khai báo peer React ≤18 nên xung đột với React 19.

---

## P0 — Đã sửa

- [x] **Refresh token / axios interceptor** — `src/lib/axios.ts`
  - Bỏ `_retryCount < 4`, mỗi request chỉ retry đúng 1 lần (`_retried`).
  - Single-flight: nhiều request hết hạn dùng chung 1 promise refresh.
  - Bỏ `console.log`, guard `error.config`, type rõ ràng, `AUTH_ENDPOINTS` tách constant.
  - Không còn truyền `withCredentials` vào body.

- [x] **Socket không bị ngắt khi refresh token** — `src/App.tsx`, `src/stores/useSocketStore.ts`
  - Effect connect chỉ phụ thuộc `!!accessToken`, không phụ thuộc giá trị token → không disconnect khi rotate token (tránh `cleanupMedia()` giữa cuộc gọi).
  - Khi token đổi, cập nhật `socket.auth.token`; đồng bộ lại trong event `connect`.
  - Thêm `connect_error` handler; `disconnectSocket()` gọi `removeAllListeners()` và reset `onlineUsers`.

- [x] **Logout không xóa toàn bộ storage** — `src/stores/useAuthStore.ts`
  - Thay `localStorage.clear()`/`sessionStorage.clear()` bằng `persist.clearStorage()` của auth + chat.
  - Chỉ xóa key `chat-scroll-*` do app tạo trong sessionStorage; theme và dữ liệu khác được giữ lại.

- [x] **Fetch nhầm hội thoại nhóm** — `src/components/chat/GroupChatCard.tsx`: `fetchMessages(id)`.

- [x] **Cuộn tin nhắn bị giật / không xuống đáy** — `src/components/chat/ChatWindowBody.tsx`
  - Bỏ lưu/khôi phục `scrollTop` qua sessionStorage.
  - Dùng `stickToBottomRef`: chỉ auto-scroll khi đang ở cuối; giữ nguyên vị trí khi đang đọc lịch sử.
  - Trạng thái "Đã gửi/Đã xem" derive trực tiếp từ store (bỏ effect + setState).

- [x] **TURN credentials bị commit** — `.env.development`, `.env.production`, `.env.example`, `README.md`
  - Xóa username/password khỏi file tracked, thêm file example + hướng dẫn `.env.local`.
  - ⚠️ Cần rotate token thật ở dịch vụ TURN (việc này nằm ngoài repo).

---

## P1 — Đã sửa một phần

- [x] Build/lint sạch: bỏ import thừa (`authService`, `ProtectedRoute`, `ProfileDialog`, `SignInPage`, `SignUpPage`, `PreferencesForm`, `useChatStore`, `useFriendStore`), thay `any`, tắt rule fast-refresh riêng cho `src/components/ui/**`.
- [x] Form đăng nhập chỉ navigate khi có `accessToken`; `ProtectedRoute` đọc state mới qua `getState()` sau `await`, giữ `location.state.from` để redirect lại trang cũ.
- [x] Bật lại `StrictMode`; thêm `ErrorBoundary`; lazy-load 4 route; inline script chống FOUC dark mode.
- [x] Lazy-load `EmojiPicker`: `ChatPage` giảm 769KB → 249KB, emoji tách chunk riêng (tải khi mở picker).
- [x] Sửa luồng call: bỏ retry đệ quy trong `maybeCreateOffer`, type payload `call:signal`, thêm dep `autoJoin`.
- [x] Chặn mutate props của store: `ProfileCard` dùng biến local cho `bio`.
- [x] `FriendRequestDialog` chỉ tải request khi dialog mở.

- [ ] **Error handling thống nhất** service throw → store → UI toast. Còn `friendService` nuốt lỗi, `SentRequest`/`AddGroupMemberModal` toast.success giả.
- [ ] **Tách `CallWindowPage.tsx`** (1.183 dòng) thành hooks signaling/WebRTC/media. Hiện mới type payload + bỏ retry; effect vẫn còn 2 warning exhaustive-deps.
- [ ] Thay match chuỗi `"cuộc gọi"` bằng metadata `kind: "call"` ở `CallWindowPage` + `MessageItem`.
- [ ] Copy i18n + `Intl.RelativeTimeFormat` trong `lib/utils.ts` (đang hardcode `vi-VN`, `"Hôm qua"`, "m" phút/tháng).
- [ ] Accessibility: `<div onClick>` → `<button>`, hover-only action trên touch, sửa `htmlFor="fistname"`, aria-label nút icon.
- [ ] Dialog xác nhận trong app thay `window.confirm` + undo.
- [ ] Dọn Tailwind 4: bỏ `@config` legacy, glob đúng `src/**`, dùng font Geist đã cài (hiện khai báo Inter).

---

## P2 — Còn lại

- [x] Lazy-load emoji-mart; viết lại phần đầu README (chạy local, env, cấu trúc); cập nhật dependency note.
- [ ] Xóa dead code: `nav-main.tsx`, `nav-projects.tsx`, `nav-secondary.tsx`, `assets/react.svg`, tab "Bảo mật" comment.
- [ ] Gom feature nằm rải: `AddFriendModal` (2 thư mục), `newGroupChat/` vs `chat/NewGroupChatModal`.
- [ ] Dedupe profile card (3 bản), empty state, theme switch, constants 25MB/MIME, `withCredentials`.
- [ ] Logger tập trung, dọn ~60 `console.error`; throttle scroll; memo selector; manualChunks nếu cần.

---

## Warning lint còn lại (chức năng không ảnh hưởng)

1. `AddFriendModal.tsx:34` — `watch()` của react-hook-form không memoizable (warning của plugin React Compiler).
2. `CallWindowPage.tsx:616, 910` — `exhaustive-deps` do các hàm được định nghĩa trong component; sẽ hết khi tách hooks ở mục P1 tương ứng.
