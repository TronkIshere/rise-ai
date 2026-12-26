# RISER AI · UI-15C · React Integration & Dynamic Campaign Media

Bản làm việc cục bộ trên mã frontend đi kèm UI-15B, mốc 22a3438. Không commit, push, tạo PR hay triển khai.

## Áp dụng

Cần có UI-15B trước, bao gồm OpenAPI, Flyway V16 và cấu hình proxy tải ảnh. Từ thư mục gốc dự án, chạy `git apply --check UI-15C/ui15c.patch` rồi `git apply UI-15C/ui15c.patch`. Hoặc chép các tệp trong rise-ai-frontend theo đúng đường dẫn. Chỉ chọn một cách. Chạy `npm ci` và `npm run verify` trong rise-ai-frontend.

## Luồng sử dụng

Chương 1 cho phép thêm, đổi hoặc gỡ bìa và tối đa 10 ảnh thư viện. Kéo thả hoặc dùng các nút mũi tên. Khi chọn một ảnh làm bìa, bìa cũ chuyển vào đúng vị trí đó. Hoàn tác áp dụng cho 20 thao tác ảnh gần nhất. Xem trước thẻ Khám phá, Trang chủ hoặc mở phần ảnh trang chi tiết với nền V2 theo lĩnh vực. Lưu ở chương 5 sau khi kiểm tra hồ sơ. Số người thụ hưởng tối thiểu là 1 theo CampaignRequest.

Ảnh mới chỉ nằm trên máy đến khi lưu. Tệp tạm, khóa chống gửi trùng và lịch sử thao tác được giữ trong bộ nhớ phiên chỉnh sửa. Nếu mất phản hồi tạo, thử lưu lại cùng nội dung trước khi rời trang. Sau khi tải lại trang, kiểm tra danh sách chiến dịch trước khi tạo lại. Khi gặp xung đột PUT, ứng dụng đọc lại dữ liệu, so sánh ảnh và chặn lần ghi tiếp theo. Hãy mở lại hồ sơ để đối chiếu. Máy chủ dọn tệp tạm hết hạn theo UI-15B.

## Bằng chứng và giới hạn

- verify-final.log ghi kiểm tra kiến trúc, hợp đồng, ESLint, TypeScript, 191 bài kiểm thử, build và kiểm tra gói phát hành. Sáu bài kiểm thử mới gồm cả trường hợp giả lập lỗi.
- eleven.log ghi phiên tải 11 ảnh qua Vite, Spring Boot và MySQL 8.4 cô lập. Dùng ảnh thử lặp lại với mã tải riêng để kiểm tra hàng đợi. Máy chủ thực trả 429, ứng dụng đợi và thử lại. 
- replay.log ghi lượt chạy cuối với 3 ảnh. Bộ thử chủ động bỏ qua phản hồi tạo đầu tiên sau khi máy chủ ghi thành công, xác nhận lần thử lại trả cùng ID. Kiểm tra đổi bìa, phiên bản cũ 409, cập nhật văn bản giữ nguyên ảnh, gỡ hết, đọc lại ảnh cũ 404 và thêm ảnh vào thư viện khi không có bìa.
- Hai lượt HTTP gọi trực tiếp mã TypeScript bằng Vite SSR. Không có kết quả duyệt hình ảnh hoặc thao tác Chromium vì thiếu tệp thực thi. Cần kiểm tra ở 375 px và 1440 px, kéo thả, bàn phím, xem ảnh lớn, chuyển 6/10 ảnh, lỗi ảnh, trang chủ và trang khám phá. Chưa chạy GitHub CI.
- assets.sha256 ghi 8 tệp nền đã đối chiếu từng byte với UI-15A.1 và RiseIcon.tsx không đổi so với bản gốc. Gói chỉ chứa thay đổi frontend.
