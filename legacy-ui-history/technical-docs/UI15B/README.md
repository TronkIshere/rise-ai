# RISER AI · UI-15B — Backend & Storage Integration

Ngày 20/12/2026 · Mốc đối chiếu [master 22a3438](https://github.com/TronkIshere/rise-ai/tree/22a3438c2e2a861d49b2ee33faff691f62f4a77b)

## Phạm vi bàn giao

Gói chứa các tệp thay đổi theo đúng đường dẫn dự án và bản vá tương đương. Dùng một trong hai cách để áp dụng vào bản sao tương thích. Với bản vá, chạy `git apply --check <đường-dẫn>/ui15b.patch` rồi `git apply <đường-dẫn>/ui15b.patch` từ thư mục gốc. Đã đối chiếu từng byte sau khi áp dụng thử trên bản sao sạch. Không có commit, push, PR hay thay đổi trên máy chủ. React, 8 nền V2, icon và mẫu 03 nằm ngoài UI-15B.

## Dữ liệu và vận hành

- Flyway V16 bổ sung campaign_media, campaign_media_operation, image_write_window và campaigns.media_revision. Cột mốc giữ nguyên quan hệ UI-14. Bìa ở vị trí 0, thư viện ở vị trí 1–10. Mỗi ảnh có một ID ổn định. Ảnh cũ giữ URL HTTPS và thứ tự. Backend không truy cập URL ngoài.
- Dùng bộ xử lý UI-14 cho JPEG, PNG và WebP tĩnh. WebP đầu ra lưu trực tiếp trong MySQL. Giới hạn mỗi tệp 5 MiB trước và sau chuyển đổi, 20 triệu pixel và tối đa 16.383 px mỗi cạnh. Giới hạn multipart 6 MiB chỉ dành cho hai đường dẫn tải ảnh tại Nginx và Spring filter.
- Ảnh tạm hết hạn sau 24 giờ. Tác vụ chạy mỗi 15 phút khi bật rise.jobs và ở chế độ ghi, dọn tối đa 50 ảnh chiến dịch mỗi lượt. Ảnh đã gỡ mất quyền đọc ngay sau commit. Dữ liệu chờ dọn vẫn tính vào dung lượng. Giữ lịch sử chống gửi trùng tối thiểu 24 giờ, dọn theo lô.
- Khóa theo chủ khi kiểm tra hạn mức 100 ảnh, 100 MiB, 10 lượt ghi trên cửa sổ 60 giây dùng chung với UI-14. Hủy ảnh không hoàn lại lượt ghi. Khi gặp RATE_LIMITED, đọc Retry-After theo giây rồi thử lại cùng khóa. Khi gặp IMAGE_QUOTA_EXCEEDED, yêu cầu giải phóng dung lượng. Không tự thử vô hạn.
- Cần MySQL 8.4, JDK 21 và libwebp như UI-14. Khi triển khai sau này, sao lưu trước khi chạy Flyway và đồng bộ phiên bản tất cả tiến trình ghi để tránh ứng dụng cũ chỉ cập nhật trường URL. Chưa chạy trên dữ liệu thật.

## Tích hợp React ở UI-15C

1. Kiểm tra form trước khi gửi. POST /api/v1/campaign-media/uploads với duy nhất phần file và Idempotency-Key riêng cho tệp. Chỉ truyền campaignId qua query khi sửa. Backend trả uploadId, expiresAt, width, height và bytes. Ảnh tạm chỉ xem trước tại máy. Hủy bằng DELETE /api/v1/campaign-media/uploads/{uploadId}.
2. POST /api/v1/campaigns dùng một Idempotency-Key riêng cho lần tạo. Khóa tùy chọn để giữ tương thích. UI mới nên luôn gửi. Mất phản hồi thì dùng lại khóa và cùng nội dung. Cùng khóa với nội dung khác trả 409. Gắn thất bại sẽ rollback toàn bộ hồ sơ và các lần nhận ảnh trong giao dịch. Tệp đã tải thành công trước đó còn dùng được nếu chưa hết hạn.
3. PUT /api/v1/campaigns/{id} gửi đầy đủ form. Khi không đổi ảnh, bỏ mediaChange và hai trường URL. Khi thay ảnh, gửi cả cover và gallery cùng expectedVersion mới nhất. Dùng mediaId cho ảnh đang gắn và uploadId cho tệp mới. Lúc tạo chỉ dùng uploadId và bỏ expectedVersion. Không gửi mediaChange bằng null. Đặt cover bằng null để gỡ bìa, gallery bằng [] để bỏ tất cả ảnh thư viện.
4. Đổi chỗ bìa bằng cách gửi trạng thái cuối, đưa bìa cũ vào đúng vị trí ảnh vừa chọn. Khi phiên bản cũ hoặc mất phản hồi PUT, tải lại chi tiết để so khớp trước khi ghi. Cập nhật cache Creator, trang chủ, khám phá và chi tiết.
5. Danh sách trả media.cover. Chi tiết có thêm media.gallery. Với UPLOAD, đọc GET /api/v1/campaigns/{id}/media/{mediaId}. Ảnh nháp cần client xác thực. Không đưa token vào URL. Với LEGACY_URL dùng url đã lọc. Thiếu ảnh thì dùng minh họa lĩnh vực có nhãn, giữ nguyên ảnh cột mốc và lớp nền.

Ví dụ phần ảnh khi sửa

```json
{
  "mediaChange": {
    "expectedVersion": 7,
    "cover": null,
    "gallery": [
      {"mediaId": "03e2e89d-88c7-4774-98ab-8d1a20fa34a7"},
      {"uploadId": "6257437e-8387-4016-bdf2-35b1ceefa3a4"}
    ]
  }
}
```

## Kết quả kiểm tra local

| Kiểm tra | Kết quả |
|---|---|
| Maven, JDK 21, MySQL Community 8.4.13 | 240/240 PASS trên 43 lớp kiểm thử, 0 bỏ qua |
| CampaignMediaIntegrationTest | 14 PASS, gồm HTTP, đồng thời, rollback, TTL, phân quyền, dữ liệu cũ và hạn mức chung |
| MilestoneImageIntegrationTest | 6 PASS |
| Hợp đồng | OpenAPI tái kiểm tra độc lập và verify-contract.mjs đạt trên 123 đường dẫn |
| V16 với dữ liệu cũ mô phỏng | Giữ thứ tự, bìa, ảnh chỉ có thư viện, bỏ URL sai giao thức, xử lý NULL |
| Nginx | Kiểm tra cú pháp và 5/5 trường hợp giới hạn thân yêu cầu với upstream giả lập |
| HTTP thực qua Nginx, Spring Boot và MySQL | 31 yêu cầu đúng kết quả mong đợi, gồm đọc nháp, 404, 409, hủy và 429 có Retry-After |

Môi trường không có Docker. Bản chạy riêng thay phần khởi tạo Testcontainers bằng kết nối MySQL cô lập tại localhost. Giữ nguyên các xác nhận kiểm thử và mã nguồn khởi tạo Testcontainers trong dự án. Gói không chứa dữ liệu thử, tài khoản, token hoặc cấu hình máy chạy. Chưa chạy CI GitHub, kiểm thử giao diện React hay triển khai. Danh sách kết quả trong tests.tsv, trạng thái HTTP trong http-smoke.txt và mã kiểm tra tệp trong SHA256SUMS.

## Cách tính kết quả

Maven test-compile đạt với toàn bộ mã bàn giao và Testcontainers gốc. Các lượt chạy dài trước đó có tiến trình JVM bị dừng với mã 137. Kết quả trên tổng hợp theo tên lớp từ báo cáo Surefire trên cùng mã cuối, trong đó có lượt chạy tách với heap tối đa 512 MiB. Mỗi lớp chỉ tính một lần. Đối chiếu tên lớp với toàn bộ tệp kiểm thử cụ thể, không tính lớp cơ sở trừu tượng. Đặc tả OpenAPI được tạo và so sánh lại ở hai lượt riêng.
