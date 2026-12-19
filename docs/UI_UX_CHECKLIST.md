# Checklist cải thiện UI/UX JoyChat

Trạng thái chốt phạm vi ngày 19/12/2026: người dùng chỉ có một laptop; các phép nghiệm thu thực tế không tự thực hiện được đã bỏ khỏi checklist và sprint, không đánh dấu đạt. Sprint không còn mục chờ trong phạm vi đã chấp thuận; chi tiết và giới hạn bằng chứng xem [CALL_REVIEW.md](CALL_REVIEW.md).

Trạng thái nghiệm thu sprint hiện hành xem [CALL_REVIEW.md](CALL_REVIEW.md). NET-01 đã merge ở PR #73 (`931ebe1`), thứ tự lịch sử A11Y-01 đã merge ở PR #74 (`29b3c6c`). Người dùng đã duyệt UI và chốt hoàn thành accessibility theo nghiệm thu bằng mắt, không yêu cầu tiếp tục Narrator. Không đưa các mục đã hoàn thành dưới đây trở lại backlog.

## Danh sách hội thoại

- [x] Desktop có danh sách gọn, tìm kiếm, bộ lọc và lối vào lời mời.
- [x] Mobile và tablet dọc mở thẳng danh sách. Chạm để mở chat, quay lại giữ vị trí.
- [x] Kiểm tra tài khoản mới, không có kết quả tìm kiếm và thao tác bằng bàn phím.
- [x] Gửi ảnh desktop và mobile để duyệt.

## Khung chat và ô soạn

- [x] Header vừa màn 320 px với tên nhóm dài.
- [x] Hội thoại ngắn bắt đầu sát dưới header. Hội thoại dài mở ở tin mới nhất.
- [x] Tin nhắn nhóm hiện tên người gửi ở đầu cụm.
- [x] Khoảng cách giữa bong bóng thống nhất ở hai phía. Mốc giờ nằm ngoài cụm tin liên tiếp.
- [x] Thanh soạn dùng trọn chiều ngang khung chat, với lề đều trên desktop và mobile.
- [x] Bản nháp theo từng hội thoại. Gửi lỗi giữ nội dung và cho thử lại.
- [x] Enter đang ghép chữ không gửi. Hỗ trợ nhiều dòng.
- [x] Tệp có bước xem trước và có thể bỏ trước khi gửi.
- [x] Gửi ảnh chat riêng, nhóm và khung lỗi để duyệt.

## Hồ sơ và cài đặt

- [x] Hồ sơ cá nhân và hồ sơ bạn bè vừa viewport, có thể đóng và cuộn ở 320 px.
- [x] Thông tin và thao tác chính dễ tìm ở giao diện sáng và tối.
- [x] Gửi ảnh hồ sơ để duyệt.

## Kiểm tra bản xem trước

- [x] Lint, build và bộ test frontend.
- [x] Chạy trên Chromium với backend và dữ liệu mẫu local.
- [x] Xác nhận giao diện trước khi tạo nhánh, commit hoặc PR.

## Sau khi duyệt UI

- [x] Tách bố cục và điều hướng hội thoại. [PR #48](https://github.com/HoangMinhTu4n/SGU_DACN/pull/48)
- [x] Tách bản nháp, phản hồi gửi lỗi và ô soạn. [PR #49](https://github.com/HoangMinhTu4n/SGU_DACN/pull/49)
- [x] Tách hộp hồ sơ và cài đặt giao diện. [PR #50](https://github.com/HoangMinhTu4n/SGU_DACN/pull/50)
- [x] Tách xử lý trùng tin khi tải lịch sử. [PR #51](https://github.com/HoangMinhTu4n/SGU_DACN/pull/51)
- [x] Dùng Conventional Commits. Viết nội dung commit, tiêu đề và mô tả PR bằng tiếng Việt.
- [x] Kiểm tra TypeScript trên từng nhánh độc lập.
- [x] Xác minh cả bốn PR đang ở trạng thái nháp và hướng vào `develop`.
