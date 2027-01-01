# Đọc hóa đơn và biên lai minh chứng: đề xuất nghiên cứu

**Trạng thái: PROPOSED, chỉ để nghiên cứu.** Viết ngày 2026-12-14 sau khi trao đổi với chủ dự án. Chưa có quyết định, chưa có dòng code nào. Các con số về model và độ chính xác dưới đây là ước lượng, chưa đo.

## Vấn đề

Minh chứng hiện chỉ là metadata. Bảng `evidence_records` lưu tiêu đề, mô tả, `fileUrl` (link do người tạo chiến dịch tự dán) và `fileHash` (`rise-ai-backend/src/main/java/com/riseai/entity/EvidenceRecord.java`). Admin tự mở link, tự đọc, tự duyệt. Hệ thống không biết hóa đơn ghi bao nhiêu tiền, ngày nào, của ai, nên:

- không phát hiện được khi tổng hóa đơn nhỏ hơn số tiền xin giải ngân;
- luật EV-01 chỉ bắt file trùng y hệt (cùng SHA-256); in lại hay scan lại cùng một hóa đơn là ra hash khác;
- chương trình on-chain chỉ chứng minh được hash không đổi sau khi neo, không chứng minh nội dung là thật (`rise-ai-solana/README.md`, mô hình tin cậy).

## Điều kiện tiên quyết: lưu được file

Backend hiện **không có chức năng tải file lên** (không có endpoint multipart). Muốn đọc hóa đơn phải có file trong tay trước.

- **Không** cho backend tự tải file từ `fileUrl`: link do người dùng nhập có thể trỏ vào mạng nội bộ của máy chủ (SSRF).
- Cần một khối việc riêng: endpoint tải lên, kho lưu file, giới hạn dung lượng và định dạng (PDF, XML, JPG, PNG), quét file, phân quyền xem file gốc, `fileHash` tính phía máy chủ thay vì do người nộp khai.

## Tầng 1: hóa đơn điện tử XML, không dùng AI

Hóa đơn điện tử ở Việt Nam (Nghị định 123/2020/NĐ-CP) là file XML có chữ ký số của người bán. Đọc XML cho kết quả chính xác tuyệt đối, nên đây là tầng nên làm trước.

Trường cần lấy: mã số thuế người bán, ký hiệu và số hóa đơn, ngày lập, tổng tiền, tiền thuế.

Kiểm tra tất định, mỗi kiểm tra sinh một finding "inconsistency, requires review" cho admin, theo đúng quy tắc ngôn ngữ của monitor:

| Kiểm tra | Bắt được |
|---|---|
| Tổng hóa đơn đã duyệt của một yêu cầu so với số tiền xin giải ngân | Xin nhiều hơn số hóa đơn chứng minh |
| Ngày hóa đơn so với thời gian của cột mốc | Hóa đơn cũ dùng lại |
| Cùng mã số thuế người bán và số hóa đơn đã xuất hiện ở cột mốc hoặc chiến dịch khác | Một hóa đơn dùng cho nhiều lần giải ngân; mạnh hơn EV-01 vì không phụ thuộc file |
| Chữ ký số hợp lệ và khớp nội dung | File XML bị sửa |

Tùy chọn: đối chiếu với cổng tra cứu hóa đơn của Tổng cục Thuế. Đây là gọi ra dịch vụ bên ngoài, cần xem điều khoản sử dụng và cần chủ dự án quyết.

## Tầng 2: ảnh chụp và biên lai giấy, dùng AI đọc

- Model thị giác nhỏ chạy cục bộ (ví dụ dòng Qwen-VL cỡ 3–7B), hoặc OCR cộng một model chữ nhỏ. Không gửi file ra ngoài (D13).
- Trích cùng các trường như tầng 1, rồi chạy cùng các kiểm tra.
- **Chỉ gợi ý:** AI không duyệt, không từ chối minh chứng, không ảnh hưởng tiền. Admin luôn thấy ảnh gốc cạnh giá trị AI đọc được, và có thể sửa.
- Khó khăn đã biết: ảnh mờ, chữ viết tay, cách ghi tiền khác nhau ("1.500.000đ", "1,5tr", "một triệu rưỡi").
- Trước khi bật phải có một bộ ảnh mẫu có đáp án để đo độ chính xác, giống cổng đánh giá M8.5 của ghi chú AI.

## Quyết định chủ dự án cần đưa ra

1. **Quyền riêng tư (liên quan D5).** Hóa đơn chứa tên, địa chỉ, mã số thuế, có khi cả số tài khoản. Đề xuất: chỉ lưu tổng tiền, ngày, số hóa đơn và mã số thuế người bán; không lưu phần còn lại; quy định ai được xem file gốc.
2. **Nơi chạy.** Đề xuất một service riêng như `rise-ai-monitoring`, không chạy model đọc file cùng chỗ với code xử lý tiền.
3. **Thứ tự.** Đề xuất: tải file lên → hóa đơn điện tử XML → AI đọc ảnh, chỉ khi số liệu cho thấy biên lai giấy chiếm tỷ lệ đáng kể.
4. **Tra cứu Tổng cục Thuế:** có gọi ra ngoài hay không.

## Việc nghiên cứu tiếp

- Định dạng XML hóa đơn điện tử theo quy định hiện hành và cách xác minh chữ ký số.
- Model thị giác nhỏ đọc hóa đơn tiếng Việt: bộ dữ liệu công khai (ví dụ các bộ hóa đơn bán lẻ tiếng Việt), độ chính xác theo trường, tốc độ trên máy cục bộ.
- Cách lưu trữ file an toàn cho minh chứng (dung lượng, quét, phân quyền, thời hạn lưu theo P4).

## Liên quan

- Đề xuất nâng cấp AI cùng ngày: luật on-chain CH-01…CH-04, phát hiện ảnh gần giống bằng perceptual hash, ghi chú AI bất đồng bộ, hỏi đáp dữ liệu tiếng Việt kiểu DataMate.
- `docs/decisions-pending.md` (P2 ghi chú AI, P4 lưu trữ dữ liệu), `docs/ai-monitoring/README.md` (D5, D13).
