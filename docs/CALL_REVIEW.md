# Bàn giao phần cuộc gọi

## Hành vi đã hoàn thiện

- Dùng lại phiên đang đổ chuông sẽ gửi lại thông báo gọi đến.
- Một người rời cuộc gọi riêng sẽ kết thúc phiên cho cả hai phía; gọi lại tạo phiên mới.
- Cuộc gọi kết thúc dọn media và ẩn nút thiết bị. Yêu cầu kết thúc thất bại giữ cửa sổ để thử lại.
- Nhãn kết nối phản ánh trạng thái RTCPeerConnection.
- Người gọi chủ động tạo offer khi sẵn sàng; phía nhận chờ thiết bị trước khi trả lời, tránh phụ thuộc thứ tự tải cửa sổ.
- Video vừa viewport: hai cột desktop, hai hàng mobile. Nút và video có nhãn tiếng Việt; trạng thái có vùng thông báo trực tiếp.
- Các lần yêu cầu media dùng chung tác vụ đang chờ. Track trả về sau khi dọn phiên được dừng ngay.
- Sự kiện tin nhắn có đủ loại hội thoại và thành viên, tránh tin cuộc gọi tạo hội thoại thiếu dữ liệu khi mở lại chat. UnreadCount chỉ chứa người nhận.

## Kiểm chứng tự động

- Backend: `npm test -- --reporter=dot` — 38 test.
- Frontend: `npm test -- --reporter=dot` — 28 test.
- Frontend: `npm run build` và `npm run lint`.
- Backend: `npm run test:e2e` — MongoDB tạm, Vite và hai phiên Edge dùng camera/micro giả lập.

E2E cố tình mở người nhận trước và làm chậm cấp thiết bị, kiểm tra kết nối video/thoại, track nhận từ xa, video đã gắn vào DOM ở cả hai phía, người nhận rời, toàn bộ track local dừng, dùng lại phiên đổ chuông sau reload, từ chối, gọi lại, nhận qua hộp thoại, tắt/bật camera, tắt micro, người gọi kết thúc, hủy khi đổ chuông và nút không tràn ngang ở chiều rộng 390 px và 1280 px.

Có thể đặt `CALL_REVIEW_SCREENSHOT_DIR` trỏ tới thư mục đầu ra có sẵn để lưu ảnh E2E.

## Tệp đính kèm, khôi phục chat và trạng thái sprint

### Tệp đính kèm và khôi phục chat — đã hoàn thiện

- [x] Tiến độ upload dạng chữ và phần trăm; phân biệt đã tải lên máy chủ với đang xử lý tệp. Không dùng progress bar theo yêu cầu duyệt giao diện.
- [x] Tên tệp và caption trong lịch sử; lưu metadata cho tin nhắn và schema archive, xử lý tên tiếng Việt.
- [x] Thử upload thực tế qua hàm backend lên Cloudinary thành công; đã xóa tệp mẫu sau khi thử.
- [x] Khôi phục hội thoại đang mở và tải lại tin nhắn sau reload; reset lựa chọn khi đăng xuất.

Kiểm chứng bổ sung: 39 test backend; 30 test frontend; lint và build frontend. Đã chụp giao diện desktop/mobile với API mẫu và xác nhận mở lại hội thoại sau reload. Bản nháp và tệp chưa gửi chưa được lưu qua reload; đây không phải khôi phục nội dung đang soạn.

### Các việc còn lại của sprint

Phạm vi sản phẩm là ứng dụng web responsive, không phát triển ứng dụng Android/iOS. Nghiệm thu sprint tập trung vào website và cuộc gọi WebRTC trong trình duyệt.

- [ ] Rà accessibility toàn website: điều hướng bàn phím, thứ tự focus, trạng thái focus, nhãn nút và tương phản.
- [ ] Rà giao diện web responsive ở các kích thước desktop, tablet và điện thoại: tràn ngang, cuộn, ô soạn và thao tác chính.
- [ ] Kiểm thử nhập tiếng Việt trong ô soạn trên trình duyệt: ghép chữ, Enter để gửi và Shift+Enter để xuống dòng.
- [ ] Thử cuộc gọi giữa hai phiên trình duyệt với camera/micro thật: cho phép, từ chối và cấp lại quyền; tắt/bật thiết bị; chất lượng âm thanh.
- [ ] Kiểm thử website khi đổi tab hoặc thu nhỏ cửa sổ, mất mạng và có mạng trở lại; hiển thị đúng trạng thái và cho phép kết nối/gọi lại khi cần.
- [ ] Thử cuộc gọi web qua TURN giữa hai mạng và xác nhận candidate pair thực sự dùng relay.
- [ ] Kiểm thử nghiệm thu upload từ giao diện tới Cloudinary trên môi trường tích hợp: ảnh/video/tài liệu, caption, lỗi và thử lại, đọc lại lịch sử sau reload. Lượt smoke Cloudinary hiện kiểm tra trực tiếp hàm backend; ảnh UI dùng API mẫu.

Kiểm tra bổ sung nếu cần hỗ trợ trình duyệt điện thoại: bàn phím ảo, bộ gõ tiếng Việt và camera/micro trong trình duyệt. Đây là kiểm thử website trên điện thoại, không phải hạng mục mobile app hay điều kiện bắt buộc riêng của sprint hiện tại.

E2E hiện dùng camera/micro giả lập và host ICE; chưa xác nhận chất lượng thiết bị thật hoặc định tuyến TURN. Không đặt yêu cầu chạy nền như ứng dụng native; hành vi đổi tab, thu nhỏ cửa sổ và khôi phục kết nối được đánh giá trong giới hạn của trình duyệt.

### Accessibility — phần đã triển khai và kiểm chứng

- [x] Bổ sung liên kết bỏ qua điều hướng đến vùng chat hoặc danh sách hội thoại; chuyển focus khi mở/quay lại chat ở viewport dưới 1024 px.
- [x] Vùng lịch sử nhận focus để cuộn bằng bàn phím; thêm nút tải tin cũ để không phụ thuộc thao tác cuộn.
- [x] Bổ sung nhãn nút avatar mở hồ sơ, nhãn video đính kèm; liên kết lỗi đăng nhập với ô nhập bằng `aria-invalid` và `aria-describedby`.
- [x] Bổ sung outline focus mặc định cho điều khiển/link; sửa màu chữ tin đã gửi ở dark mode và token destructive cho chữ lỗi/nút ở hai theme.
- Kiểm chứng: 30 test frontend, build và lint; `cd Backend && npm run test:a11y` chạy Edge headless với dữ liệu store mẫu, kiểm tra lỗi đăng nhập, Enter mở hội thoại, chuyển focus mobile, skip link, focus lịch sử, Enter tải tin cũ và tràn ngang của màn danh sách ở 390/768/1280 px.

Chưa đánh dấu hoàn tất mục rà accessibility toàn website: cần rà tiếp các dialog/menu, thứ tự đọc lịch sử với screen reader và tương phản đầy đủ trên các màn/trạng thái. Kiểm tra viewport ở lượt này chỉ là smoke màn danh sách, chưa thay thế nghiệm thu responsive toàn website.

### Duyệt UI và công việc còn lại sau lượt này

- [x] Chụp UI chat desktop 1440 × 900 và điện thoại 390 × 844 ở light/dark mode; ảnh focus bàn phím và lỗi đăng nhập (dữ liệu hội thoại mẫu).
- [x] Người dùng đã duyệt bộ ảnh UI và cho phép tạo PR vào `develop`.
- [ ] Rà bàn phím, giữ/trả focus trong dialog và menu: hồ sơ, kết bạn, tạo nhóm, thêm thành viên, xác nhận và cuộc gọi.
- [ ] Kiểm tra thứ tự đọc lịch sử và thông báo trạng thái bằng screen reader.
- [ ] Đo tương phản trên toàn bộ màn hình, theme và trạng thái còn lại.
- [ ] Nghiệm thu responsive toàn bộ màn hình ở desktop/tablet/điện thoại, gồm cuộn và ô soạn.

Các mục nhập tiếng Việt, thiết bị thật, mất mạng/khôi phục, TURN hai mạng và upload Cloudinary tích hợp ở danh sách sprint phía trên vẫn chưa hoàn tất. Ảnh duyệt lưu local trong `.call-review/`; quy tắc agent lưu local tại `rule.md`, không đưa vào Git.

### Lượt tiếp theo — bàn phím trong dialog nhóm

- [x] Rà CI và diff; merge PR #63 → #64 → #65 vào `develop` theo thứ tự, mọi check/status có báo cáo đều thành công (gồm E2E WebRTC ở PR thay đổi mã).
- [x] Tái hiện mất focus sau khi chọn người trong dialog tạo nhóm; trả focus về ô mời thành viên khi chọn/bỏ chọn trong hai dialog nhóm.
- [x] Dialog thêm thành viên nhận focus ở ô mời và trả focus về nút tùy chọn nhóm khi đóng bằng Escape.
- [x] Không gợi ý lại người đã chọn; thông báo số thành viên đã chọn bằng vùng status.
- [x] Giới hạn chiều cao dialog, cho cuộn khi viewport thấp; tên dài không đẩy nút bỏ chọn ra ngoài.
- [x] E2E Edge với store mẫu ở 1280 × 800, 768 × 800, 390 × 620 và kiểm tra chiều cao 390 × 480: Enter chọn/bỏ chọn, Tab/Shift+Tab trong dialog, Escape và focus trả về, không tràn ngang.
- [x] 30 test frontend, lint, build và E2E accessibility trước đó đều qua.
- [x] Người dùng đã duyệt ảnh UI dialog nhóm và cho phép tạo PR draft vào `develop` cho phạm vi thay đổi lần này.

Chạy kiểm thử: `cd Backend` rồi `npm run test:a11y:groups`. Đặt `GROUP_DIALOG_SCREENSHOT_DIR` để lưu ảnh; ảnh dùng dữ liệu mẫu, không nghiệm thu thao tác tạo nhóm/thêm người qua API thật. Các mục dialog hồ sơ/kết bạn/xác nhận/cuộc gọi, screen reader và nghiệm thu responsive toàn website vẫn còn mở.

### Lượt tiếp theo — bàn phím trong dialog kết bạn

- [x] Rà CI và diff PR #66; các check/status đều thành công, không có nhận xét yêu cầu sửa; đã merge vào `develop` (merge commit `5293ca3`).
- [x] Tái hiện mất focus sau tìm kiếm do ô nhập bị disable; dùng trạng thái chỉ đọc khi chờ và trả focus về ô tìm kiếm khi hoàn tất, kể cả khi kích hoạt nút Tìm bằng bàn phím.
- [x] Chọn người bằng Enter chuyển focus tới ô lời nhắn; Quay lại hoặc gửi thành công đưa focus về ô tìm kiếm và giữ kết quả đã tìm.
- [x] Gửi lỗi giữ lời nhắn và trả focus về ô lời nhắn để sửa/thử lại; bổ sung vùng status thông báo số kết quả tìm kiếm.
- [x] E2E Edge ở 1280 × 800, 768 × 800, 390 × 620: tìm kiếm có/không có kết quả, chọn/quay lại, gửi lỗi/thử lại/thành công, Tab/Shift+Tab, Escape trả focus về nút mở dialog, kiểm tra tràn ngang và giới hạn viewport.
- [x] 30 test frontend, lint, build và E2E dialog kết bạn đã qua; chụp UI desktop/tablet/điện thoại, trạng thái lỗi và dark mode.
- [x] Người dùng đã duyệt bộ ảnh dialog kết bạn lần này và cho phép tạo PR draft target `develop`.

Chạy kiểm thử: `cd Backend` rồi `npm run test:a11y:friends`; đặt `FRIEND_DIALOG_SCREENSHOT_DIR` để lưu ảnh. E2E dùng store/service mẫu, gồm lỗi gửi giả lập, chưa thay thế nghiệm thu kết bạn qua API thật hoặc screen reader. Các mục dialog hồ sơ/xác nhận/cuộc gọi và nghiệm thu accessibility/responsive toàn website vẫn chưa hoàn tất.

### Lượt tiếp theo — bàn phím trong dialog tài khoản

- [x] Rà diff và CI PR #67; mọi check/status đều thành công, không có nhận xét yêu cầu sửa; merge vào `develop` (merge commit `166dc3c`).
- [x] Khi mở dialog tài khoản từ menu, đặt focus ban đầu ở tab Hồ sơ; khi đóng bằng Escape hoặc nút Đóng, trả focus về nút menu tài khoản.
- [x] Bổ sung tên cho nhóm tab và vùng nội dung; vùng nội dung nhận focus để cuộn bằng bàn phím, viền focus đặt trong khung.
- [x] E2E Edge ở 1280 × 800, 768 × 800, 390 × 620: mở từ menu, mũi tên + Enter chuyển tab, Space đổi theme, End cuộn vùng nội dung, Tab/Shift+Tab trong dialog, Escape/nút Đóng và mở lại; kiểm tra tràn ngang và giới hạn viewport.
- [x] 30 test frontend, lint, build và E2E dialog tài khoản đã qua; chụp tab Hồ sơ/Giao diện, desktop/tablet/điện thoại, light/dark mode và vùng form sau cuộn.
- [x] Người dùng đã duyệt bộ ảnh dialog tài khoản lần này và cho phép tạo PR draft target `develop`.

Chạy kiểm thử: `cd Backend` rồi `npm run test:a11y:profile`; đặt `PROFILE_DIALOG_SCREENSHOT_DIR` để lưu ảnh. E2E dùng tài khoản mẫu, không gửi cập nhật hồ sơ/ảnh đại diện tới API thật và chưa xác nhận screen reader. Phần hồ sơ người khác, dialog xác nhận/cuộc gọi, tương phản và nghiệm thu accessibility/responsive toàn website vẫn còn mở.

### Lượt tiếp theo — hồ sơ người khác và focus hộp xác nhận

- [x] Rà diff và CI PR #68; mọi check/status đều thành công, không có nhận xét yêu cầu sửa; merge vào `develop` (merge commit `7b7964f`).
- [x] Hồ sơ người khác nhận focus ở tiêu đề khi mở từ header hoặc avatar tin nhắn; đóng trả focus về nơi đã mở.
- [x] Hộp xác nhận đặt focus ban đầu ở Hủy; hỗ trợ điểm trả focus tùy chọn và giới hạn chiều cao khi cần cuộn.
- [x] Hủy/Escape từ xác nhận hủy kết bạn/chặn trả focus về đúng nút trong hồ sơ, chỉ đóng một tầng; khi nút mở đã bị xóa sau thành công giả lập thì focus về tiêu đề hồ sơ.
- [x] Xác nhận rời nhóm trả focus về nút tùy chọn nhóm khi hủy bằng Escape.
- [x] E2E Edge ở 1280 × 800, 768 × 800, 390 × 620: Tab/Shift+Tab trong hồ sơ/xác nhận, Hủy/Escape, không gọi thao tác khi hủy, focus dự phòng và giới hạn viewport; xác nhận rời nhóm được kiểm tra ở chiều rộng 1280/390.
- [x] 30 test frontend, lint, build và E2E hồ sơ/xác nhận đã qua; chụp desktop/tablet/điện thoại, light/dark mode và xác nhận rời nhóm.
- [x] Bỏ đường kẻ phân cách giữa nội dung và hàng nút trong ConfirmDialog theo phản hồi UI.
- [x] Thu hẹp ConfirmDialog so với card hồ sơ bên dưới: chừa 2rem mỗi bên trên điện thoại, tối đa 22rem từ breakpoint sm; thêm bóng để phân biệt tầng dialog.
- [x] Người dùng đã duyệt lại bộ ảnh sau khi bỏ đường kẻ và thu hẹp hộp xác nhận; cho phép tạo PR draft target `develop`.

Chạy kiểm thử: `cd Backend` rồi `npm run test:a11y:contacts`; đặt `CONTACT_DIALOG_SCREENSHOT_DIR` để lưu ảnh. E2E dùng store mẫu, chỉ mô phỏng thành công hủy kết bạn để kiểm tra focus; không gọi API hủy/chặn/rời nhóm thật. Chưa nghiệm thu lỗi request hoặc screen reader. Dialog cuộc gọi, kiểm tra toàn bộ hộp xác nhận khi request đang chờ/thất bại, tương phản và accessibility/responsive toàn website vẫn còn mở.

### Lượt tiếp theo — trạng thái và bàn phím trong dialog cuộc gọi đến

- [x] Rà diff và CI PR #69; chờ E2E/backend hoàn tất thành công rồi mới merge vào `develop` (merge commit `fa54922`).
- [x] Sửa từ chối thất bại vẫn đóng dialog: giữ lời mời gọi đến, hiển thị lỗi và cho thử lại; bổ sung lỗi khi chấp nhận thất bại.
- [x] Thông báo trạng thái đang nhận/từ chối bằng vùng status; khóa hai nút khi chờ và chặn gửi trùng tác vụ.
- [x] Focus vào tiêu đề lúc mở/đang chờ; thêm mô tả loại cuộc gọi và người gọi; khi đóng trả focus về nơi trước đó. Dùng nhãn Cuộc gọi thoại thay cho Cuộc gọi audio.
- [x] Reset trạng thái theo phiên gọi; phản hồi nhận/từ chối cũ không đóng lời mời mới hoặc mở cửa sổ cho phiên đã bị thay thế.
- [x] E2E Edge ở 1280 × 800, 768 × 800, 390 × 620: Tab/Shift+Tab, Escape không làm mất lời mời, chờ/lỗi/thử lại nhận và từ chối, focus sau đóng, không tràn ngang và phản hồi cũ khi có cuộc gọi mới.
- [x] 30 test frontend, lint và build đã qua; chụp trạng thái đổ chuông/chờ/lỗi ở desktop/tablet/điện thoại và light/dark mode.
- [x] E2E WebRTC tích hợp đã qua sau thay đổi: hai phiên trình duyệt, nhận/từ chối/gọi lại, video/thoại, tắt bật thiết bị và kết thúc; camera/micro giả lập, host ICE, không xác nhận TURN.
- [x] Ẩn outline riêng ở tiêu đề dialog cuộc gọi đến theo phản hồi UI; giữ focus tiêu đề và viền focus các nút khi dùng Tab.
- [x] Người dùng đã duyệt lại bộ ảnh sau khi ẩn outline tiêu đề, giữ viền focus nút khi Tab; cho phép tạo PR draft target `develop`.

Chạy kiểm thử UI: `cd Backend` rồi `npm run test:a11y:incoming`; đặt `INCOMING_CALL_SCREENSHOT_DIR` để lưu ảnh. Kiểm thử UI dùng store/service mẫu và lỗi mạng giả lập, không gọi người thật. Luồng nhận thành công chỉ kiểm tra URL cửa sổ bằng mock; E2E WebRTC tích hợp là kiểm chứng riêng. Chưa nghiệm thu thiết bị thật, TURN, screen reader hoặc toàn bộ cửa sổ cuộc gọi. Các mục hộp xác nhận khi request đang chờ/thất bại và nghiệm thu toàn website vẫn còn mở.

### Lượt tiếp theo — xác nhận xóa hội thoại khi chờ/lỗi

- [x] Rà diff và CI PR #70; chờ E2E hoàn tất thành công rồi merge vào `develop` (merge commit `d93de9e`).
- [x] ConfirmDialog tự quản lý trạng thái chờ, chặn gửi trùng và ngăn đóng bằng Hủy/X/Escape/bấm ngoài trong khi request đang chạy; hiển thị status Đang xử lý.
- [x] Xóa hội thoại riêng/nhóm đưa lỗi lên dialog: giữ hội thoại và hộp xác nhận khi thất bại, hiển thị lỗi để thử lại; chỉ thông báo thành công sau khi xóa thành công.
- [x] Hủy sau lỗi trả focus về nút tùy chọn hội thoại; xóa thành công trả focus về danh sách khi thẻ đã bị gỡ. Đóng/mở lại không giữ lỗi cũ.
- [x] Giữ bố cục xác nhận đã duyệt: chiều ngang gọn, không đường kẻ giữa nội dung/nút, tiêu đề không outline nhưng nút vẫn có focus khi dùng bàn phím.
- [x] E2E với store thật và service mẫu ở 1280 × 800, 768 × 800, 390 × 620 cho cả hội thoại riêng/nhóm: chờ, chặn đóng/gửi trùng, lỗi giữ dữ liệu, hủy/mở lại, thử lại thành công, focus và giới hạn viewport.
- [x] 30 test frontend, lint, build, E2E xóa hội thoại và E2E hồi quy hồ sơ/xác nhận đã qua.
- [x] Người dùng đã duyệt bộ ảnh trạng thái chờ/lỗi xóa hội thoại và cho phép tạo PR draft target `develop`.

Chạy: `cd Backend` rồi `npm run test:a11y:delete`; đặt `DELETE_CONFIRM_SCREENSHOT_DIR` để lưu ảnh. Kiểm thử dùng service trì hoãn/lỗi giả lập; không xóa hội thoại thật trên môi trường tích hợp. Phần lỗi request của rời nhóm/hủy kết bạn/chặn vẫn cần xử lý và kiểm chứng riêng vì các store hiện tự bắt lỗi. Chưa đánh dấu hoàn tất accessibility/responsive toàn website, screen reader, thiết bị thật, TURN hoặc upload Cloudinary tích hợp.

### Lượt tiếp theo — lỗi xác nhận rời nhóm/hủy kết bạn/chặn

- [x] Rà diff và CI PR #71; toàn bộ check/status thành công (gồm E2E WebRTC); merge vào `develop` (merge commit `90924db`).
- [x] Store rời nhóm, hủy kết bạn và chặn chuyển lỗi lên ConfirmDialog để giữ hộp thoại và cho thử lại; chỉ sửa dữ liệu local sau khi service thành công.
- [x] Rời nhóm thành công trả focus về danh sách sau khi header/hộp xác nhận được gỡ khỏi DOM.
- [x] E2E với store thật và service mẫu ở 1280 × 800, 768 × 800, 390 × 620 cho ba thao tác: chờ, khóa nút, chặn gửi trùng/đóng, lỗi giữ dữ liệu/dialog, hủy/mở lại, thử lại thành công và focus sau rời nhóm.
- [x] 30 test frontend, lint, build và E2E mới/hồi quy hồ sơ-xác nhận đã qua; chụp trạng thái chờ/lỗi, desktop/tablet/điện thoại và dark mode.
- [x] Người dùng đã duyệt bộ ảnh xác nhận rời nhóm/hủy kết bạn/chặn và cho phép tạo PR draft target `develop`.

Chạy: `cd Backend` rồi `npm run test:a11y:actions`; đặt `CONFIRM_ACTION_SCREENSHOT_DIR` để lưu ảnh. Service được trì hoãn và cho lỗi giả lập; không rời nhóm/hủy kết bạn/chặn tài khoản thật trên môi trường tích hợp.

### Checklist sprint còn lại — hiện hành sau lượt này

Danh sách này tổng hợp phần còn mở; các mục chưa hoàn tất trong lịch sử phía trên không được hiểu là đã nghiệm thu toàn website.

- [ ] Hoàn tất CI/review và merge thay đổi rời nhóm/hủy kết bạn/chặn ở nhánh `feat/confirm-actions-retry` vào `develop`; UI đã được người dùng duyệt, cho phép tạo PR draft.
- [ ] Hoàn tất accessibility toàn website: screen reader (thứ tự đọc lịch sử, thông báo trạng thái), đo tương phản đầy đủ và rà các điều khiển/trạng thái còn lại của cửa sổ cuộc gọi.
- [ ] Nghiệm thu responsive toàn bộ màn hình ở desktop/tablet/điện thoại: tràn ngang, cuộn, ô soạn và thao tác chính. Các smoke viewport hiện tại chưa thay thế lượt nghiệm thu này.
- [ ] Kiểm thử bộ gõ tiếng Việt trong ô soạn trên trình duyệt: ghép chữ, Enter gửi, Shift+Enter xuống dòng.
- [ ] Thử cuộc gọi bằng camera/micro thật: cho phép, từ chối/cấp lại quyền, tắt bật thiết bị và chất lượng âm thanh.
- [ ] Kiểm thử đổi tab/thu nhỏ cửa sổ, mất mạng/có mạng lại: trạng thái hiển thị, khôi phục kết nối và gọi lại trong giới hạn trình duyệt.
- [ ] Thử TURN giữa hai mạng và xác nhận candidate pair thực sự dùng relay. E2E hiện chỉ xác nhận host ICE.
- [ ] Nghiệm thu upload từ UI tới Cloudinary ở môi trường tích hợp: ảnh/video/tài liệu, caption, lỗi/thử lại và đọc lịch sử sau reload; smoke backend/ảnh UI mẫu chưa thay thế việc này.

Các lượt UI dùng service mẫu vẫn cần kiểm chứng với API thật khi nghiệm thu tích hợp. Phạm vi là website responsive; bàn phím ảo và thiết bị trên trình duyệt điện thoại thật là kiểm tra bổ sung nếu cần hỗ trợ, không phát triển mobile app.
