# Frontend Review — Fix Checklist (đã hoàn tất)

Trạng thái chốt phạm vi ngày 19/12/2026: người dùng chỉ có một laptop; các phép nghiệm thu thực tế không tự thực hiện được đã bỏ khỏi checklist và sprint, không đánh dấu đạt. Sprint không còn mục chờ trong phạm vi đã chấp thuận; chi tiết và giới hạn bằng chứng xem [CALL_REVIEW.md](../docs/CALL_REVIEW.md).

Trạng thái bên dưới là lịch sử đợt review #1–#25. Tiến độ sprint hiện hành xem [CALL_REVIEW.md](../docs/CALL_REVIEW.md): NET-01/#73 và A11Y-01/#74 đã merge; accessibility đã đóng theo quyết định nghiệm thu bằng mắt của người dùng. Không mở lại các mục review đã hoàn tất từ checklist này.

Worktree: `frontend-review-fixes`. Tất cả hạng mục review đã được xử lý qua các PR atomic (#1–#25) nhắm vào nhánh `develop`.

Trạng thái: `[x]` = đã sửa. Kiểm tra cuối: `npm run build` ✅, `npm run lint` ✅ (0 error, 1 warning `watch()` của react-hook-form).

> Cài dependency: `npm ci --legacy-peer-deps` (`@emoji-mart/react` khai báo peer React ≤18).

## P0 — Đã sửa

- [x] Refresh token: retry 1 lần, single-flight, guard config, bỏ log debug — `src/lib/axios.ts`.
- [x] Socket không disconnect khi rotate token; cập nhật `socket.auth`; `connect_error`; dọn listener — `src/App.tsx`, `src/stores/useSocketStore.ts`.
- [x] Logout chỉ xóa storage của app — `src/stores/useAuthStore.ts`.
- [x] Fetch đúng hội thoại nhóm — `src/components/chat/GroupChatCard.tsx`.
- [x] Cuộn tin nhắn: chỉ auto-scroll khi ở cuối, bỏ sessionStorage — `src/components/chat/ChatWindowBody.tsx`.
- [x] TURN credentials ra khỏi file tracked, thêm `.env.example`; ⚠️ vẫn cần rotate token cũ.

## P1 — Đã sửa

- [x] Build/lint sạch (hết unused import, `any`, state thừa).
- [x] Error handling luồng bạn bè: service/store không nuốt lỗi, UI toast đúng.
- [x] Redirect sau login, giữ URL gốc; ProtectedRoute đọc state mới, chống init 2 lần.
- [x] ErrorBoundary + StrictMode + lazy route + chống FOUC dark mode.
- [x] Tách `CallWindowPage` thành `useCallSession` (1.190 → ~245 dòng).
- [x] Metadata `callMessageIds` thay match chuỗi "cuộc gọi" ở UI.
- [x] `Intl.RelativeTimeFormat`/`DateTimeFormat` + dictionary copy dùng chung (`src/lib/i18n.ts`).
- [x] Dialog xác nhận thay `window.confirm` (`ConfirmDialog`).
- [x] Tailwind 4: `@theme inline`, plugin trong CSS, xóa `tailwind.config.ts`, dùng font Geist.
- [x] Accessibility: nút hover-only hiện trên mobile, `<button>` thay div-click, `htmlFor`, aria-label.
- [x] Xóa dead code (nav-*, PrivacySettings, react.svg).
- [x] Gom feature: `addFriend/`, gộp list nhóm vào `chat/`.
- [x] Dùng chung hằng số file, empty state, theme toggle, profile header.

## P2 — Đã sửa

- [x] Logger tập trung (`src/lib/logger.ts`), dọn ~60 `console.*`.
- [x] Memo selector cho danh sách/tin nhắn; tách chunk `emoji-data` (521KB → 89KB cho EmojiPicker).
- [x] README hướng dẫn chạy/env/cấu trúc; checklist cập nhật trạng thái.

## Còn lưu ý ngoài repo

- Rotate credential TURN đã từng nằm trong lịch sử git.
- Hoàn tác sau khi xóa hội thoại cần endpoint khôi phục từ backend.
- Toàn bộ copy riêng từng feature vẫn nằm ở component; tách dần sang namespace i18n khi cần đa ngôn ngữ.
- 1 warning lint còn lại: `watch()` của react-hook-form không memoizable (chỉ ảnh hưởng React Compiler).
