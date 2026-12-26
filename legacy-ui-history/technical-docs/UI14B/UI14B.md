# Rise AI · UI-14B · Backend & Storage

Gói thay đổi cục bộ so với [db4bf1a](https://github.com/TronkIshere/rise-ai/tree/db4bf1a99251c269cb2fbcabbaf2a9eda1f98de0). Hai thư mục rise-ai-backend và rise-ai-frontend chứa các tệp mới hoặc thay đổi theo đường dẫn gốc. Phần frontend chỉ sửa cấu hình proxy Nginx. Chưa có React, triển khai, commit hay push.

## Sử dụng API

1. Chủ chiến dịch DRAFT hoặc REJECTED gửi POST /api/v1/campaigns/{campaignId}/milestone-images bằng multipart/form-data gồm một phần file. Để trình duyệt tự tạo boundary. Lưu uploadId, expiresAt, width và height từ data của HTTP 201. Ảnh tạm riêng tư trong 24 giờ.
2. Khi tạo hoặc sửa mốc, giữ nguyên trường nghiệp vụ. Thêm `"imageChange":{"action":"SET","uploadId":"<UUID>","expectedImageId":null}` khi chưa có ảnh. Khi thay, truyền UUID ảnh cũ vào expectedImageId. Gỡ bằng `"imageChange":{"action":"REMOVE","expectedImageId":"<UUID>"}` khi sửa. Bỏ trường để giữ nguyên. Không gửi REMOVE khi tạo.
3. Dùng Idempotency-Key riêng cho từng thao tác tải và tạo. Dùng lại đúng khóa với cùng dữ liệu nếu mất phản hồi. Khóa tùy chọn có 1–100 ký tự ASCII in được, không có khoảng trắng. Bản ghi khóa được dọn sau 24 giờ. Nếu gặp 409 khi sửa, đọc lại mốc trước khi quyết định thay. Nếu gặp 410, tải lại bằng khóa mới.
4. GET /api/v1/milestones/{id}/image/{imageId} trả WebP nhị phân cho ảnh đang gắn và có quyền xem. Dùng client xác thực lấy Blob cho ảnh nháp. Không đưa token vào URL. Không dùng minh chứng làm ảnh. Trường image của mốc trả null hoặc đối tượng id, width, height.

## Vận hành

- Flyway V15 thêm cột nullable vào campaign_milestones, bảng milestone_image và milestone_operation. Ảnh cũ của UI-13B ở frontend không tự nhập vào DB. Mốc cũ có image null.
- Quyết định triển khai cần duyệt trước khi triển khai thật. Thay kho đối tượng ngoài bằng bảng MySQL riêng tư có khóa UUID và LONGBLOB. Liên kết và trạng thái ảnh cùng giao dịch. Danh sách mốc chỉ truy vấn metadata. Dự trù thêm dung lượng ổ đĩa, sao lưu và replication. Kiểm tra max_allowed_packet đủ chứa câu lệnh với dữ liệu ảnh, khuyến nghị ít nhất 16 MiB. Sao lưu trước khi chạy migration.
- Mỗi chủ có tối đa 100 ảnh, 100 MiB đã mã hóa, 10 lượt lưu ảnh mới/phút. Ảnh tạm và ảnh đã gỡ còn chờ dọn vẫn tính hạn mức. Bật rise.jobs.enabled trên backend có quyền ghi. Dọn mỗi 15 phút, tối đa 50 ảnh không liên kết và 500 khóa mỗi lượt. Khi tác vụ tắt cần theo dõi tồn đọng.
- JPEG, PNG, WebP tĩnh. Tối đa 5 MiB cả đầu vào và đầu ra, 20 triệu pixel, cạnh tối đa 16.383 px. Nginx và Spring cho phép 6 MiB tính cả multipart. Một lượt mã hóa đồng thời mỗi tiến trình, khi bận trả 429. Chạy JDK 21 và libwebp 64-bit có thể nạp qua JNA. Dockerfile cài libwebp7. Cần kiểm tra bộ nhớ khi tải đồng thời và trước khi triển khai.
- Giới hạn kiểm chứng. Chưa build Docker hoặc chạy CI từ xa. Các bài tích hợp dùng MySQL 8.4.9 cô lập qua bộ kết nối tạm thay phần khởi tạo Testcontainers trong bản sao kiểm thử. Không sửa lớp hỗ trợ kiểm thử của dự án. Kiểm thử mất kho mô phỏng lỗi ghi JDBC. Chưa thử ngắt máy chủ DB. Chưa kiểm thử giao diện.

## Chạy lại

Trong rise-ai-backend có Docker, JDK 21, Maven và libwebp, chạy `mvn clean test` rồi `mvn -DskipTests package`. Trong rise-ai-frontend chạy `node scripts/verify-contract.mjs`. Kiểm thử HTTP bổ sung ở evidence dùng Nginx cổng 8395 trỏ tới backend cổng 8396, chỉ dùng trong môi trường thử riêng. Xem các bản tóm tắt trong evidence, không cộng các bài chạy trùng.
