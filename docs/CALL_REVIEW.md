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

- [ ] Rà điều hướng bàn phím, thứ tự focus, trạng thái focus, nhãn nút và tương phản toàn ứng dụng.
- [ ] Thử bàn phím ảo và bộ gõ tiếng Việt trên điện thoại thật.
- [ ] Thử cuộc gọi trên trình duyệt điện thoại với quyền camera/micro vật lý, từ chối/cấp lại quyền, chuyển ứng dụng nền, mất mạng/khôi phục và chất lượng âm thanh thực tế.
- [ ] Thử cuộc gọi qua TURN giữa hai mạng và xác nhận candidate pair thực sự dùng relay.
- [ ] Kiểm thử nghiệm thu upload từ giao diện tới Cloudinary trên môi trường tích hợp: ảnh/video/tài liệu, caption, lỗi và thử lại, đọc lại lịch sử sau reload. Lượt smoke Cloudinary hiện kiểm tra trực tiếp hàm backend; ảnh UI dùng API mẫu.

E2E hiện dùng camera/micro giả lập và host ICE; kiểm tra viewport mobile chưa thay thế kiểm thử điện thoại thật.
