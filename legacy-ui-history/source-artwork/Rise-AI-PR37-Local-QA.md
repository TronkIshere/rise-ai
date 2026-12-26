# Rise AI · Local QA PR #37

Ngày 13/11/2026 · Desktop 1440 × 900 · DPR 1 · Playwright Chromium 141.0.7390.37

- PR [#37](https://github.com/TronkIshere/rise-ai/pull/37) · nhánh `feat/frontend-all-remaining-pages-b2-1440-20261112` · base là nhánh PR #36.
- SHA kiểm thử và đã push `1d8f3f539fb9574d31008b8f6cfc1802729586d6`. Working tree sạch. PR còn Draft và chưa merge.

| Hạng mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| Frontend Verify | **PASS** · 7 cổng kiểm tra, 26/26 unit test và production build | [Log](frontend-verify.log) |
| Chromium Desktop | **PASS** · 15/15 màn hình, không có lỗi bất ngờ | [JSON](qa-report.json) · [Log](chromium.log) |
| Backend Integration | **PASS** · 21/21 kiểm tra với Spring Boot, Java 21 và MySQL 8.4 QA | [Functional JSON](backend-integration.json) · [Functional log](backend-integration.log) · [Donor JSON](donor-flow.json) · [Donor log](donor-flow.log) |
| Visual QA | **PASS** · 15 ảnh PNG toàn trang ở viewport 1440 × 900, DPR 1 | [Chỉ mục ảnh](#ảnh-nghiệm-thu) · [Trước sửa](visual-baseline.log) · [Sau sửa](visual-fixed.log) |
| Regression | **PASS** · Homepage smoke, Discovery 24/24, Campaign Flow 20/20, Dashboard 20/20 | [Discovery](final-regression-campaign-discovery-react.log) · [Campaign Flow](final-regression-campaign-flow-synchronized.log) · [Dashboard](final-regression-dashboard-suite.log) · [Homepage và luồng donor](donor-flow.json) |
| API Contract | **PASS** · 114 paths OpenAPI, kiểm tra luồng đọc/ghi thực tế, phân quyền 401/403 và idempotency | [Frontend Verify](frontend-verify.log) · [Functional JSON](backend-integration.json) · [Donor JSON](donor-flow.json) |
| Hosted CI | **BLOCKED** · ba workflow kết thúc trước khi runner chạy bước kiểm tra nào | [Frontend Verify](https://github.com/TronkIshere/rise-ai/actions/runs/43272250568) · [Staging](https://github.com/TronkIshere/rise-ai/actions/runs/43272250808) · [CI](https://github.com/TronkIshere/rise-ai/actions/runs/43272250374) |

## Lỗi đã sửa

- Khôi phục nền Login và độ tương phản, thống nhất hiển thị dấu tiếng Việt, mở rộng thẻ Workspace cho tài khoản một vai trò và khôi phục sticky cho bảng điều hướng Admin Finding.
- Ngăn nội dung dài trong Dispute làm tràn ngang. Bổ sung Retry cho lịch sử và xác minh tải lại thành công qua GET 200.
- Giữ khóa idempotency riêng cho từng payload giải ngân. Khi gửi A thành công ở Backend nhưng trình duyệt mất phản hồi, sau đó thử B rồi quay lại A, lần gửi lại trả đúng bản ghi `SUBMITTED` với cùng ID và khóa.
- Sửa lint của runner và bổ sung kiểm tra kích thước, độ tương phản nền, focus bàn phím, vùng hiển thị Workspace và lỗi HTTP, console hoặc API ngoài dự kiến.

## Kiểm tra với dữ liệu QA

- Guest và các vai trò DONOR, CREATOR, ADMIN được kiểm tra qua đăng nhập, deep link, quay lại sau đăng nhập, reload và từ chối truy cập theo vai trò.
- DONOR hoàn tất Discovery → Detail → Contribution → Dashboard. Backend ghi contribution `PENDING` và refund `REQUESTED` đúng một lần khi replay. Dispute ghi tin nhắn 201 và tải lại lịch sử 200.
- CREATOR tạo và sửa chiến dịch, tạo milestone và gửi duyệt. Đã thử gửi bằng chứng và yêu cầu giải ngân trên milestone QA hoạt động. ADMIN duyệt chiến dịch QA, xem ledger, chạy reconciliation, acknowledge finding, xem Audit và requeue thủ công Outbox và Alert về `PENDING`.
- Spring Boot chạy loopback với MySQL 8.4 dùng dữ liệu QA dùng một lần. Trường hợp mất phản hồi và Retry được mô phỏng ở tầng vận chuyển trình duyệt. Runner chụp ảnh chính thức dùng API thật trực tiếp. Relay/webhook bên ngoài bị tắt trong môi trường QA. Không xác nhận giao nhận bên ngoài, AI inference hoặc thanh toán thực.
- Campaign Flow 20/20 chạy trong bản sao WSL tạm với một lệnh đợi heading Login để đồng bộ bước kiểm tra. Suite cũ được giữ nguyên trong Git. Donor flow trực tiếp cũng được kiểm tra riêng với Backend.
- Production build báo cảnh báo chunk JavaScript 754 kB. `npm ci` báo 7 advisory mức moderate. Không có thay đổi Backend, schema, OpenAPI hoặc mã của các trang đã chốt. Môi trường Spring Boot và MySQL QA đã được dọn sau khi kiểm thử.

## Ảnh nghiệm thu

| Vai trò | Ảnh gốc |
| --- | --- |
| Guest | [Login](guest-login-1440.png) · [404](guest-not-found-1440.png) |
| Donor | [Workspace](donor-workspace-1440.png) · [Dispute Thread](donor-dispute-thread-1440.png) |
| Creator | [Workspace](creator-workspace-1440.png) · [New Campaign](creator-campaign-editor-new-1440.png) · [Edit Campaign](creator-campaign-editor-1440.png) · [Campaign Detail](creator-campaign-detail-1440.png) |
| Admin | [Workspace](admin-workspace-1440.png) · [Review](admin-review-1440.png) · [Escrow](admin-escrow-1440.png) · [Monitoring](admin-monitoring-1440.png) · [Finding](admin-finding-1440.png) · [Delivery](admin-delivery-1440.png) · [Audit](admin-audit-1440.png) |

Ảnh các bước đã ghi qua API QA gồm [Dispute Messages](donor-dispute-messages-1440.png), [Campaign Submitted](creator-campaign-submitted-1440.png), [Evidence & Disbursement](creator-evidence-disbursement-1440.png) và [Campaign Ledger](admin-escrow-campaign-ledger-1440.png).

## Quyết định

SHA này đủ điều kiện đề xuất khóa revision theo tiêu chí nghiệm thu local ở Desktop 1440 × 900. PR #37 vẫn Draft. Nghiệm thu hình ảnh của chủ dự án, review độc lập, hosted CI và thứ tự tích hợp vẫn đang chờ.
