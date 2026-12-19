# Bàn giao sprint — đối chiếu lịch sử ngày 18–19/12/2026

## Kết luận hiện hành

Trạng thái sau nghiệm thu: NET-01 đã merge qua PR #73 tại `931ebe1`; bản sửa A11Y-01 về thứ tự lịch sử đã merge qua PR #74 tại `29b3c6c`. Không còn bản sửa mã đang chờ trong hai hạng mục này. Accessibility đã được người dùng chốt hoàn thành theo nghiệm thu bằng mắt; không yêu cầu tiếp tục Narrator. Người dùng tiếp tục chốt phạm vi với một laptop: các phép nghiệm thu thực tế không tự thực hiện được đã được đưa ra khỏi checklist và sprint; không còn mục nghiệm thu đang chờ trong phạm vi hiện hành. Không mở lại các tính năng đã xong.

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

- [x] Accessibility: người dùng chấp nhận hoàn thành sprint dựa trên UI đã duyệt, các bản sửa và test hiện có; bỏ yêu cầu nghiệm thu Narrator. Screen reader thật và tương phản các trạng thái chưa đo không được ghi là đã kiểm chứng đạt.
- [x] Lượt nghiệm thu tích hợp chat/ô soạn trên bản `develop` cuối đạt ở 320/390/768/1280 px; API thật và MongoDB tạm. Một lượt hồi quy tích hợp responsive/ô soạn đã hoàn tất trong phạm vi này. Bố cục responsive đã làm và duyệt ở #48/#50/#58; Enter khi IME ghép chữ và Shift+Enter đã làm/kiểm tra ở #49. Bộ gõ tiếng Việt thực tế là kiểm tra bổ sung, không phải tính năng mới.
- Nghiệm thu cuộc gọi ngoài điều kiện giả lập đã được đưa ra khỏi phạm vi sprint theo quyết định của người dùng với một laptop; xem quyết định chốt phạm vi ở cuối tài liệu. Không ghi các phép thử này là đã đạt.
- [x] Upload UI → backend local thật → Cloudinary thật: PNG/PDF/MP4, caption/tên tiếng Việt, 503 giả lập và thử lại, đọc lịch sử sau reload đều đạt; ba tệp mẫu đã xóa (`ok`). Chưa kiểm tra deployment staging/production cụ thể.

Các trường hợp thực tế trên chưa có bằng chứng hoàn tất trong lịch sử đã đối chiếu; không đánh dấu đạt, cũng không chuyển thành các dự án triển khai lại. Nếu nghiệm thu phát hiện lỗi thì ghi rõ bước tái hiện, kết quả mong đợi/thực tế và phạm vi sửa.

## Kiểm chứng và giới hạn đã biết

- Lượt kiểm chứng bản sửa gần nhất: frontend 40 test, lint và build; E2E thứ tự lịch sử, accessibility hiện có và NET-01 đạt. CI PR #74 (head `fe9f750`) gồm test/coverage, WebRTC và test thứ tự lịch sử đều thành công.
- E2E WebRTC dùng MongoDB tạm, Vite và hai phiên Edge: video/thoại, nhận/từ chối/gọi lại, bật tắt thiết bị, kết thúc và dọn track. Dùng camera/micro giả lập, host ICE; chưa xác nhận chất lượng thiết bị thật hay TURN khác mạng.
- E2E UI của các lượt bổ sung dùng store/service mẫu hoặc store thật với service lỗi/trì hoãn giả lập. Không xem đó là bằng chứng nghiệm thu API thật từ giao diện.
- Ảnh UI và `rule.md` lưu local, không push; chỉ tạo PR thay đổi UI sau khi người dùng đã duyệt ảnh.
- Phạm vi sản phẩm là website responsive, không phát triển ứng dụng Android/iOS. Kiểm tra trình duyệt điện thoại thật là bổ sung khi cần hỗ trợ; không đặt yêu cầu chạy nền như ứng dụng native.

Lịch sử bàn giao chi tiết của từng lượt vẫn có trong Git và mô tả PR. Tài liệu hiện tại thay các danh sách “còn lại” bị lặp, không xóa bằng chứng lịch sử.

## Nghiệm thu sau merge PR #72 — kết quả local

- 10 cặp token màu chính ở light/dark đạt 6,02:1–14,63:1; không suy rộng thành tất cả trạng thái UI đạt tương phản.
- NET-01 tái hiện trong nghiệm thu: gửi lại sau offline/online trả HTTP 201, DB có tin nhưng UI không hiện tới khi reload. Đã sửa và merge qua PR #73 tại `931ebe1`; chi tiết ở mục NET-01 bên dưới.
- A11Y-01 phát hiện ban đầu: cây accessibility liệt kê tin mới trước tin cũ, khác thứ tự nhìn thấy. Thứ tự DOM/cây accessibility đã sửa qua PR #74; lượt nghe bằng screen reader thật vẫn chưa xác nhận.
- Báo cáo và bằng chứng local: `.call-review/acceptance/ACCEPTANCE.md`, `upload-report.json`, `network-report.json`, `chat-aria.yml`, ảnh trước/sau reload.
- Các phép thử thiết bị thật, TURN hai mạng, screen reader thật và phục hồi media/background vẫn chưa xác nhận. Chỉ ghi nhận nghiệm thu; không thay đổi mã sản phẩm hoặc mở PR mới.

## NET-01 — bản sửa giới hạn, UI đã duyệt

- [x] Tái hiện bằng unit test trước sửa: HTTP thành công nhưng không có socket echo thì lịch sử không thêm tin.
- [x] Gửi tin nhắn văn bản riêng/nhóm đưa phản hồi HTTP vào hàm thêm tin hiện có, dùng chung chống trùng theo ID với socket. Không tải lại bucket lịch sử đã có nhưng rỗng.
- [x] 10 test mới: thiếu socket, socket tới trước/sau HTTP, lỗi/thử lại, chuyển chat lúc đang gửi; kiểm tra đúng hội thoại, không nhân đôi và giữ metadata phân trang.
- [x] Tổng 40 test frontend, lint và build đạt.
- [x] E2E backend thật/MongoDB tạm: offline giữ bản nháp; online trả 201, socket bị trì hoãn có chủ đích nhưng tin xuất hiện trước khi nối lại, không reload; kiểm tra một tin trong DB/UI, sau nối lại và reload vẫn không trùng.
- [x] Người dùng đã duyệt ảnh NET-01 trước reload và cho phép tạo PR draft target `develop`.
- [x] [PR #73](https://github.com/HoangMinhTu4n/SGU_DACN/pull/73): review không ghi nhận lỗi cần chặn merge; CI test, E2E, GitGuardian và Vercel đều thành công trên head `c232555`. Đã merge vào `develop` tại `931ebe1`.

Nhánh local: `feat/fix-net-01-message-ack`. Chạy `cd Backend` rồi `npm run test:e2e:message-ack`; đặt `NET_01_SCREENSHOT_DIR` để lưu ảnh. Phạm vi chỉ sửa NET-01 cho tin nhắn văn bản; không đổi giao diện, API, xử lý tệp, logic reconnect hay A11Y-01. Ảnh được chụp trước reload, backend local thật và dữ liệu mẫu trong MongoDB tạm.

## A11Y-01 — kết quả xác minh sau PR #73

- [x] Đối chiếu mã tại thời điểm sau PR #73, trước PR #74: `reverseMessages` đảo danh sách trước khi render; cả container và danh sách dùng `column-reverse`. Phù hợp với bằng chứng local `chat-aria.yml`: tin số 2 đứng trước tin số 1 trong cây accessibility, trong khi giao diện nhìn cũ → mới. Đây là trạng thái trước sửa, không còn là mã hiện hành.
- Ghi nhận lịch sử, không còn là việc chờ của sprint: xác nhận thứ tự đọc bằng screen reader thật: đã thử Narrator có sẵn trên Windows; chỉ quan sát được cửa sổ rỗng rồi cửa sổ biến mất, tiến trình không còn chạy. Chưa thu được lượt đọc hợp lệ, không đánh dấu đạt hoặc kết luận hành vi giọng đọc từ cây accessibility.
- Ghi nhận lịch sử, không còn là việc chờ của sprint: thông báo tin mới bằng screen reader thật chưa được xác nhận. Lịch sử hiện dùng `role="region"`, chưa có bằng chứng nghiệm thu thông báo tin mới. Các `role="status"`/`role="alert"` ở ô soạn và trạng thái tải chỉ là bằng chứng mã, không thay thế lượt nghe thực tế.
- Tại lượt xác minh này chưa sửa mã. Sau đó người dùng đã cho phép sửa riêng thứ tự đọc; bản sửa đã merge ở mục dưới. Báo cáo xác minh ban đầu: `.call-review/acceptance/A11Y-01.md`.

## A11Y-01 — bản sửa thứ tự lịch sử đã merge

- [x] Test E2E tái hiện trước sửa: DOM trả tin 30 → 11 thay vì 11 → 30.
- [x] Render lịch sử cũ → mới trong DOM và bố cục; điều chỉnh nhận diện tin trước/tin cuối để giữ nhóm người gửi, mốc giờ và biên nhận đúng tin.
- [x] E2E trên store mẫu: thứ tự DOM/cây accessibility trùng thứ tự hiển thị; mở/mở lại ở đáy; tải trang cũ bằng nút/bàn phím và cuộn đầu; giữ vị trí khi tải cũ hoặc nhận tin lúc đang đọc; theo tin mới khi ở đáy; 1280/390 px không tràn ngang. Đã thêm vào workflow E2E.
- [x] 40 test frontend, lint/build; E2E accessibility hiện có và NET-01 đều đạt.
- [x] Chụp ảnh local `.call-review/a11y-01/history-1280.png` và `history-390.png`; cây accessibility `history-aria.yml`. Chạy lại bằng `cd Backend` rồi `npm run test:a11y:history`; đặt `A11Y_01_SCREENSHOT_DIR` nếu cần ảnh.
- [x] Người dùng đã duyệt ảnh desktop/mobile và cho phép tạo PR draft target `develop` cho bản sửa này.
- [x] [PR #74](https://github.com/HoangMinhTu4n/SGU_DACN/pull/74): review không ghi nhận lỗi chặn merge; toàn bộ CI test/coverage, E2E (gồm test thứ tự lịch sử), GitGuardian và Vercel thành công trên head `fe9f750`. Đã merge vào `develop` tại `29b3c6c`.

Phạm vi chỉ là thứ tự lịch sử và hành vi cuộn đi kèm; không bổ sung thông báo tin mới hay sửa các phần nghiệm thu khác. Kiểm tra cây accessibility không thay thế lượt nghe bằng screen reader thật; phần này vẫn chưa xác minh do giới hạn Narrator đã ghi ở trên.

## Chốt checklist sau PR #74

- [x] Đóng hạng mục accessibility theo quyết định nghiệm thu bằng mắt của người dùng. Bỏ yêu cầu tiếp tục Narrator và chấp nhận phần bằng chứng còn thiếu trong phạm vi sprint; không tuyên bố các lượt nghe hoặc đo tương phản chưa thực hiện là đã đạt.
Không còn mục nghiệm thu đang chờ trong phạm vi sprint đã được người dùng chốt lại. Các phép thử thiết bị thật, điều kiện mạng/cửa sổ thực tế và bộ gõ OS được đưa ra khỏi phạm vi theo quyết định bên dưới; không đánh dấu đạt.

Không bổ sung hạng mục triển khai mới. Không sửa mã hay tạo PR tiếp theo khi chưa thống nhất phạm vi.

Lượt screen reader sau PR #74: đã mở Edge/JoyChat với dữ liệu mẫu và khởi chạy Narrator; người dùng xác nhận thấy Edge và nghe được Narrator. Screenshot cho thấy hộp hướng dẫn bàn phím lần đầu, dù UI Automation chỉ trả cửa sổ/title bar. Công cụ chưa liệt kê được Edge này để điều khiển lượt đọc; chưa xác nhận nội dung nghe thực tế cho lịch sử và trang cũ. Sau đó người dùng yêu cầu dừng Narrator và chốt hoàn thành accessibility bằng nghiệm thu bằng mắt; không còn chờ lượt nghe này để đóng sprint. Kịch bản/bằng chứng local: `.call-review/acceptance/SCREEN-READER-AFTER-74.md`.

Quyết định nghiệm thu hiện hành: accessibility đã đóng theo chấp thuận của người dùng, không phải xác nhận toàn bộ tiêu chí WCAG hay mọi tổ hợp screen reader/trình duyệt đã được kiểm thử. Giữ nguyên bằng chứng và giới hạn kiểm chứng ở trên; không tự mở lại hạng mục này.


## Quyết định chốt phạm vi với một laptop — 19/12/2026

Người dùng xác nhận chỉ có một laptop và yêu cầu agent tự làm các phép nghiệm thu có thể thực hiện; phần không tự làm được bỏ khỏi checklist và sprint. Đây là quyết định giảm phạm vi nghiệm thu, không phải bằng chứng các phép thử bị bỏ đã đạt.

Lượt kiểm chứng bổ sung local:

- Dùng Edge qua Playwright, backend Express thật, MongoDB tạm và hai tài khoản mẫu; bỏ cờ media giả lập, không dùng DB/tài khoản thật.
- Khi đặt quyền trình duyệt thành từ chối, yêu cầu camera/micro trả `NotAllowedError` đúng như dự kiến. Đây là kết quả API trình duyệt, chưa phải nghiệm thu UI xử lý lỗi quyền của ứng dụng.
- Khi đặt lại quyền thành cho phép, yêu cầu camera/micro vẫn trả `NotAllowedError`. Dừng trước bước kết nối hai peer; chưa xác định nguyên nhân thuộc môi trường tự động, quyền hệ điều hành hay thiết bị. Không kết luận lỗi sản phẩm, không sửa mã.
- Script local: `.call-review/physical-laptop.mjs`. Các context/trình duyệt, Vite, backend và MongoDB tạm được đóng trong `finally`. Không ghi hình hoặc lưu âm thanh.

Đưa ra khỏi checklist và phạm vi sprint theo yêu cầu người dùng:

- Camera/micro vật lý và chu trình cho phép/từ chối/cấp lại qua UI thực tế: phiên tự động chưa truy cập được thiết bị sau khi cấp quyền.
- Chất lượng âm thanh: không có người nghe ở đầu bên kia để xác nhận.
- Đổi tab/thu nhỏ và mất mạng/có mạng lại trong điều kiện thực tế: chưa có bằng chứng nghiệm thu; không thay bằng mô phỏng headless hoặc thay đổi kết nối toàn máy.
- TURN giữa hai mạng độc lập và candidate relay: không có hai mạng/thiết bị cho lượt nghiệm thu này.
- Bộ gõ tiếng Việt OS thực tế: chưa có lượt nhập thực tế được xác nhận; giữ nguyên các kiểm tra composition event, Enter và Shift+Enter đã đạt.

Sprint đã hoàn tất trong phạm vi được người dùng chấp thuận. Không còn công việc mã hoặc nghiệm thu đang chờ trong checklist hiện hành; giữ nguyên giới hạn bằng chứng lịch sử. Không tự mở lại các phép thử đã bỏ, không tạo PR hoặc sửa mã sản phẩm trong lượt chốt này.
