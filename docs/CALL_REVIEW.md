# Bàn giao sprint — đối chiếu lịch sử ngày 18–19/12/2026

## Kết luận hiện hành

Đã đối chiếu Git first-parent của `develop`, nội dung commit, trạng thái và mô tả PR trên GitHub theo ngày Việt Nam (UTC+7).

- Ngày 18/12: PR #47–#62, 16 PR đã merge vào `develop`.
- Ngày 19/12: PR #63–#72, 10 PR đã merge (#63–#72); PR #72 merge sau đối chiếu tại `33993e7`.
- Tổng cộng sau khi đóng PR #72: 26 PR đã merge. Đây là số PR, không phải số chức năng còn thiếu.
- Chức năng và bố cục chính đã được triển khai từ ngày 18. Các PR ngày 19 chủ yếu bổ sung focus/nhãn accessibility, sửa lỗi xử lý request và kiểm thử hồi quy trên chức năng có sẵn.
- Trong phạm vi sprint được ghi nhận ở tài liệu này, PR #72 đã được đưa vào `develop`; không còn PR tính năng đang chờ trong danh sách đã đối chiếu. Không mở lại các tính năng đã hoàn thành chỉ vì còn kiểm tra nghiệm thu.

## Phần đã triển khai — không đưa lại vào backlog tính năng

| Phần | Bằng chứng | Trạng thái |
| --- | --- | --- |
| Danh sách hội thoại, tìm kiếm/bộ lọc, bố cục desktop/mobile, header và cuộn chat | [#48](https://github.com/HoangMinhTu4n/SGU_DACN/pull/48), `11c7dc6`, `22b1c0e`; `docs/UI_UX_CHECKLIST.md` | Đã merge, đã kiểm tra viewport và duyệt ảnh |
| Bản nháp theo hội thoại, giữ nội dung khi gửi lỗi, nhiều dòng, chống gửi Enter lúc IME đang ghép chữ | [#49](https://github.com/HoangMinhTu4n/SGU_DACN/pull/49), `e7cc2a9` | Đã merge; PR đã ghi kiểm tra Enter/Shift+Enter và lỗi gửi |
| Hồ sơ cá nhân/người khác, theme, layout màn hình nhỏ và xác nhận thao tác | [#50](https://github.com/HoangMinhTu4n/SGU_DACN/pull/50), `5e45b29` | Đã merge, kiểm tra cả viewport 320 px |
| Chống trùng bạn bè/tin nhắn; đăng ký trùng tài khoản; tìm người và lời mời | #47, #51–#54 | Đã merge |
| Vòng đời gọi/nhận/từ chối/gọi lại/kết thúc, dọn media, offer/answer và tin cuộc gọi đầy đủ | [#55](https://github.com/HoangMinhTu4n/SGU_DACN/pull/55)–[#59](https://github.com/HoangMinhTu4n/SGU_DACN/pull/59) | Đã merge, có E2E hai người |
| Giao diện và trạng thái kết nối cuộc gọi responsive | [#58](https://github.com/HoangMinhTu4n/SGU_DACN/pull/58), `7767a9f` | Đã merge, đã duyệt desktop/mobile |
| Tên tệp/caption trong lịch sử, metadata archive, trạng thái upload bằng chữ | [#60](https://github.com/HoangMinhTu4n/SGU_DACN/pull/60), [#61](https://github.com/HoangMinhTu4n/SGU_DACN/pull/61) | Đã merge; smoke upload qua backend tới Cloudinary thành công |
| Khôi phục hội thoại đang mở và tải tin nhắn sau reload; reset khi đăng xuất | [#62](https://github.com/HoangMinhTu4n/SGU_DACN/pull/62), `221fe8f` | Đã merge; không bao gồm lưu bản nháp/tệp chưa gửi qua reload |
| Tương phản đã sửa, skip link, bàn phím/nhãn và focus các dialog nhóm, kết bạn, tài khoản, hồ sơ, xác nhận | #63–#69 (#65 là tài liệu) | Đã merge, có ảnh duyệt và E2E tương ứng |
| Dialog cuộc gọi đến: chờ/lỗi/thử lại, focus và không tác động nhầm phiên gọi mới | [#70](https://github.com/HoangMinhTu4n/SGU_DACN/pull/70) | Đã merge; ẩn outline tiêu đề, giữ viền focus nút |
| Xác nhận xóa hội thoại: chờ/lỗi/thử lại, giữ dữ liệu khi thất bại và focus sau xóa | [#71](https://github.com/HoangMinhTu4n/SGU_DACN/pull/71) | Đã merge |
| Rời nhóm/hủy kết bạn/chặn: truyền lỗi từ store lên xác nhận để thử lại, focus sau rời nhóm | [#72](https://github.com/HoangMinhTu4n/SGU_DACN/pull/72), `ef2fd30` | Đã merge tại `33993e7`, UI đã duyệt |

Các hash `20beae0` và `2e2cfdd` trên nhánh review local là bản cherry-pick phục vụ xem bản kết hợp, không phải một lượt triển khai tính năng mới. Khi thống kê tiến độ dùng PR đã merge và lịch sử first-parent của `develop`, tránh đếm đôi commit từ nhánh local/merge commit.

## Việc thực sự còn lại

### Đóng phần mã hiện tại

- [x] Checklist đã đối chiếu nằm trong commit `4caf7d2` của PR #72; CI/review đạt, đã merge vào `develop` tại `33993e7`.

Chưa ghi nhận thêm một chức năng mới cụ thể phải viết lại trong sprint này. Sau khi đóng PR #72, tiến hành nghiệm thu; chỉ mở hạng mục sửa mã khi có lỗi tái hiện hoặc yêu cầu mới rõ ràng.

### Kiểm chứng còn thiếu — không phải triển khai lại chức năng

- [ ] Accessibility nghiệm thu: screen reader (đọc lịch sử/thông báo) và đo tương phản các trạng thái chưa đo. Các luồng focus/bàn phím đã có PR và E2E ở bảng trên, không rà lại từ đầu nếu không có regression.
- [x] Lượt nghiệm thu tích hợp chat/ô soạn trên bản `develop` cuối đạt ở 320/390/768/1280 px; API thật và MongoDB tạm. Một lượt hồi quy tích hợp responsive/ô soạn đã hoàn tất trong phạm vi này. Bố cục responsive đã làm và duyệt ở #48/#50/#58; Enter khi IME ghép chữ và Shift+Enter đã làm/kiểm tra ở #49. Bộ gõ tiếng Việt thực tế là kiểm tra bổ sung, không phải tính năng mới.
- [ ] Nghiệm thu cuộc gọi ngoài điều kiện giả lập: camera/micro thật, quyền cho phép/từ chối/cấp lại, chất lượng âm thanh; đổi tab/thu nhỏ và mất mạng/có mạng lại; TURN giữa hai mạng với candidate relay được xác nhận.
- [x] Upload UI → backend local thật → Cloudinary thật: PNG/PDF/MP4, caption/tên tiếng Việt, 503 giả lập và thử lại, đọc lịch sử sau reload đều đạt; ba tệp mẫu đã xóa (`ok`). Chưa kiểm tra deployment staging/production cụ thể.

Các trường hợp thực tế trên chưa có bằng chứng hoàn tất trong lịch sử đã đối chiếu; không đánh dấu đạt, cũng không chuyển thành các dự án triển khai lại. Nếu nghiệm thu phát hiện lỗi thì ghi rõ bước tái hiện, kết quả mong đợi/thực tế và phạm vi sửa.

## Kiểm chứng và giới hạn đã biết

- Lượt kiểm chứng gần nhất: frontend 30 test, lint và build; E2E cho các dialog/bàn phím và request thất bại/thử lại.
- E2E WebRTC dùng MongoDB tạm, Vite và hai phiên Edge: video/thoại, nhận/từ chối/gọi lại, bật tắt thiết bị, kết thúc và dọn track. Dùng camera/micro giả lập, host ICE; chưa xác nhận chất lượng thiết bị thật hay TURN khác mạng.
- E2E UI của các lượt bổ sung dùng store/service mẫu hoặc store thật với service lỗi/trì hoãn giả lập. Không xem đó là bằng chứng nghiệm thu API thật từ giao diện.
- Ảnh UI và `rule.md` lưu local, không push; chỉ tạo PR thay đổi UI sau khi người dùng đã duyệt ảnh.
- Phạm vi sản phẩm là website responsive, không phát triển ứng dụng Android/iOS. Kiểm tra trình duyệt điện thoại thật là bổ sung khi cần hỗ trợ; không đặt yêu cầu chạy nền như ứng dụng native.

Lịch sử bàn giao chi tiết của từng lượt vẫn có trong Git và mô tả PR. Tài liệu hiện tại thay các danh sách “còn lại” bị lặp, không xóa bằng chứng lịch sử.

## Nghiệm thu sau merge PR #72 — kết quả local

- 10 cặp token màu chính ở light/dark đạt 6,02:1–14,63:1; không suy rộng thành tất cả trạng thái UI đạt tương phản.
- NET-01 tái hiện trong nghiệm thu: gửi lại sau offline/online trả HTTP 201, DB có tin nhưng UI không hiện tới khi reload. Bản sửa local theo yêu cầu người dùng được ghi ở mục NET-01 bên dưới; chưa merge.
- A11Y-01: cây accessibility của lịch sử liệt kê tin mới trước tin cũ, khác thứ tự nhìn thấy; cần xác nhận bằng screen reader thật. Chưa sửa.
- Báo cáo và bằng chứng local: `.call-review/acceptance/ACCEPTANCE.md`, `upload-report.json`, `network-report.json`, `chat-aria.yml`, ảnh trước/sau reload.
- Các phép thử thiết bị thật, TURN hai mạng, screen reader thật và phục hồi media/background vẫn chưa xác nhận. Chỉ ghi nhận nghiệm thu; không thay đổi mã sản phẩm hoặc mở PR mới.

## NET-01 — bản sửa giới hạn, UI đã duyệt

- [x] Tái hiện bằng unit test trước sửa: HTTP thành công nhưng không có socket echo thì lịch sử không thêm tin.
- [x] Gửi tin nhắn văn bản riêng/nhóm đưa phản hồi HTTP vào hàm thêm tin hiện có, dùng chung chống trùng theo ID với socket. Không tải lại bucket lịch sử đã có nhưng rỗng.
- [x] 10 test mới: thiếu socket, socket tới trước/sau HTTP, lỗi/thử lại, chuyển chat lúc đang gửi; kiểm tra đúng hội thoại, không nhân đôi và giữ metadata phân trang.
- [x] Tổng 40 test frontend, lint và build đạt.
- [x] E2E backend thật/MongoDB tạm: offline giữ bản nháp; online trả 201, socket bị trì hoãn có chủ đích nhưng tin xuất hiện trước khi nối lại, không reload; kiểm tra một tin trong DB/UI, sau nối lại và reload vẫn không trùng.
- [x] Người dùng đã duyệt ảnh NET-01 trước reload và cho phép tạo PR draft target `develop`.

Nhánh local: `feat/fix-net-01-message-ack`. Chạy `cd Backend` rồi `npm run test:e2e:message-ack`; đặt `NET_01_SCREENSHOT_DIR` để lưu ảnh. Phạm vi chỉ sửa NET-01 cho tin nhắn văn bản; không đổi giao diện, API, xử lý tệp, logic reconnect hay A11Y-01. Ảnh được chụp trước reload, backend local thật và dữ liệu mẫu trong MongoDB tạm.
