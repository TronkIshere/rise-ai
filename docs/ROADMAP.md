# Lộ trình Rise AI

Mục tiêu: một người quyên góp có thể tự kiểm tra tiền của mình đi đâu, và nền tảng không thể giải ngân sai luật dù có muốn.

> **Trạng thái tài liệu: ĐỀ XUẤT.** Chủ dự án chưa duyệt các mốc G2 trở đi, thời lượng và các con số tài chính. Tài liệu này không phải cam kết. Việc nào đã có quyết định thì nằm ở [`decisions-pending.md`](decisions-pending.md) và các [ADR](../rise-ai-backend/docs/decisions/README.md).

## Các chặng

Mỗi chặng kết thúc bằng một **cổng**. Không qua cổng thì không mở chặng sau, kể cả khi đã hết thời gian dự kiến.

| Chặng | Kết quả | Thời lượng dự kiến | Trạng thái |
|---|---|---|---|
| G0 | Nền tảng: backend, sổ cái, giám sát, giao diện | | Xong |
| G1 | Ký quỹ trên Solana devnet | | Đã chạy trọn, còn thử Phantom |
| G2 | Bên độc lập thật, vận hành liên tục | 4–6 tuần | Đề xuất |
| G3 | Kiểm toán, khóa và quyền nâng cấp | 6–8 tuần | Đề xuất |
| G4 | Thí điểm với một tổ chức thật | 3 tháng | Đề xuất, cần ý kiến pháp lý |
| G5 | Mở rộng | | Hướng đi, chưa lên lịch |

### G0. Nền tảng (xong)

Chiến dịch theo cột mốc, minh chứng, đóng góp, hoàn tiền, giải ngân, tranh chấp, tất toán, sổ cái chỉ ghi thêm, đối soát, giám sát theo luật và giao diện cho bốn vai trò.

### G1. Ký quỹ trên Solana devnet (đã chạy trọn, còn thử Phantom)

- Chương trình `campaign_escrow` với rVND là token Token-2022.
- Gateway gửi mỗi lệnh đúng một lần và chỉ tin kết quả đã `finalized`.
- Trang ký từ ví riêng cho guardian, co-signer và người thụ hưởng.

**Cổng G1:** một lượt giải ngân chạy trọn trên devnet, có cả nhánh bị chặn, kèm link Explorer cho từng bước: **đạt** ngày 2027-01-01 ([`solana-devnet-run.md`](solana-devnet-run.md)). Còn lại: ba vai trò ký một lượt bằng tiện ích Phantom thật, vì lượt chạy trên dùng ví thử.

### G2. Bên độc lập thật, vận hành liên tục

- Trao vai trò guardian và co-signer cho hai bên ngoài nhóm phát triển, bằng `hand_over_guardian` và `hand_over_co_signer`.
- RPC riêng thay cho RPC công cộng, cảnh báo khi ví vận hành sắp hết SOL hoặc khi có giao dịch ngoài sổ.
- Bản demo công khai ở chế độ chỉ đọc.
- Quay một video ngắn.

**Cổng G2:** 14 ngày liên tục trên devnet, không có giao dịch ngoài sổ, không có sai lệch đối soát, ít nhất 10 lần giải ngân do hai bên ngoài đồng ký.

### G3. Kiểm toán, khóa và quyền nâng cấp

- Kiểm toán độc lập cho `campaign_escrow` ([P6](decisions-pending.md)).
- Ví approver chuyển sang multisig, ví dụ Squads. Chương trình nhận mọi địa chỉ ví nên không phải sửa mã.
- Khóa operator nằm trong KMS hoặc HSM.
- Quyền nâng cấp thuộc về multisig, hoặc bị bỏ hẳn.
- Đăng nhập hai lớp cho Admin ([P5](decisions-pending.md)).

**Cổng G3:** mọi phát hiện mức cao và nghiêm trọng đã được sửa và kiểm tra lại; không còn khóa đơn lẻ nào có thể tự nâng cấp chương trình hoặc tự duyệt giải ngân.

### G4. Thí điểm với một tổ chức thật

Một tổ chức từ thiện, một chiến dịch nhỏ, hạn mức thấp. Tiền thật đi qua tài khoản ngân hàng ký quỹ; rVND vẫn chỉ là biên nhận.

Cần trước khi bắt đầu: ý kiến pháp lý về gây quỹ và giữ tiền hộ, thỏa thuận với ngân hàng, quy trình xử lý khiếu nại, và quyết định riêng của chủ dự án về việc dùng mạng nào.

**Cổng G4:** chiến dịch tất toán xong, số dư ngân hàng khớp số đang ký quỹ ở mọi kỳ xác nhận, người thụ hưởng xác nhận mọi khoản đã nhận.

### G5. Mở rộng

Các hướng dưới đây là khả năng, chưa phải yêu cầu:

| Hướng | Tận dụng gì của Solana | Cần trả lời trước |
|---|---|---|
| Quyên góp bằng stablecoin từ ví | Token chuẩn SPL, Solana Pay | Luật về tài sản số tại nơi vận hành |
| Nền tảng trả phí thay cho guardian và co-signer | Người trả phí tách khỏi người ký | Chống lạm dụng, hạn mức |
| Nhiều nền tảng từ thiện dùng chung chương trình | Chương trình công khai, IDL | Tách cấu hình theo từng nền tảng |
| Chứng nhận minh bạch cho tổ chức | Chứng thực trên chain | Ai có quyền cấp, khi nào thu hồi |

## Đo điều gì

| Chỉ số | Vì sao quan trọng | Mục tiêu đề xuất |
|---|---|---|
| Giải ngân có đủ minh chứng, đồng ký và cửa sổ phản đối | Đây là lời hứa chính | 100%, do chương trình ép buộc |
| Giao dịch do nền tảng ký nhưng không có trong sổ | Dấu hiệu lộ khóa hoặc lỗi | 0 |
| Tuổi của lần xác nhận dự trữ gần nhất | Bằng chứng cũ thì không còn giá trị | Dưới 7 ngày |
| Người quyên góp lưu lại mã phản đối | Không có mã thì không có quyền chặn | Trên 50% |
| Khoản giải ngân được người thụ hưởng xác nhận | Khép vòng tới người nhận cuối | Trên 90% trong 14 ngày |

## Kế hoạch tài chính

> **Số liệu minh họa.** Đơn vị triệu đồng. Các con số cho thấy cách ra quyết định, không phải báo giá, không phải dự báo doanh thu.

**Nguyên tắc.** Rise AI không trích phần trăm từ tiền quyên góp và không phát hành token để gọi vốn. Kịch bản gốc giả định **doanh thu bằng 0**.

### Sáu tháng cho G2 và G3

Tiền đầu kỳ 600. Quỹ dự phòng bằng hai tháng vận hành.

| Kịch bản | Phát triển mỗi tháng | Vận hành mỗi tháng | Kiểm toán, quý 2 | Thu mỗi tháng | Cuối quý 1 | Cuối quý 2 | Dự phòng cần có |
|---|---:|---:|---:|---:|---:|---:|---:|
| Gốc, không có thu | 40 | 30 | 120 | 0 | 390 | 60 | 60 |
| Có thu 15 từ tháng thứ tư | 40 | 30 | 120 | 15 | 390 | 105 | 60 |
| Chi phí vượt 20% | 48 | 36 | 144 | 0 | 348 | −48 | 72 |

Kịch bản gốc chạm đúng mức dự phòng. Kịch bản vượt chi phí thiếu **120** để giữ được dự phòng, nên chỉ ký hợp đồng kiểm toán khi đã có nguồn cho khoản đó.

### Mười hai tháng, tới hết thí điểm

Không có thu, cần **960** đầu kỳ: phát triển 420, kiểm toán 120, vận hành 360, dự phòng 60.

| Quý | Việc chính | Phát triển | Kiểm toán | Vận hành | Cuối quý |
|---|---|---:|---:|---:|---:|
| 1 | G2: bên độc lập, vận hành liên tục | 120 | 0 | 90 | 750 |
| 2 | G3: kiểm toán, khóa | 120 | 120 | 90 | 420 |
| 3 | G4: chuẩn bị và mở thí điểm | 90 | 0 | 90 | 240 |
| 4 | G4: chạy và tất toán thí điểm | 90 | 0 | 90 | 60 |

Với 600 đầu kỳ, kế hoạch này thiếu **360**.

### Nguồn thu có thể thử

| Nguồn | Ai trả | Điều kiện |
|---|---|---|
| Phí dùng nền tảng theo tháng | Tổ chức từ thiện | Chỉ sau thí điểm, có gói miễn phí cho tổ chức nhỏ |
| Báo cáo minh bạch cho chương trình trách nhiệm xã hội | Doanh nghiệp tài trợ | Báo cáo chỉ dùng dữ liệu đã công khai |
| Ủng hộ tự nguyện cho nền tảng | Người quyên góp | Tách riêng khỏi khoản quyên góp, mặc định bằng 0 |
| Tài trợ nghiên cứu và hệ sinh thái | Quỹ, chương trình hỗ trợ | Không đổi luật giải ngân để nhận tài trợ |

### Chi phí trên chain

Một chiến dịch 3 cột mốc, 100 khoản đóng góp và 3 lần giải ngân tốn khoảng **0,069 SOL**, gần như toàn bộ là tiền đặt cọc lưu trữ. [Cách tính](../rise-ai-solana/README.md#accounts). Chi phí tăng theo số khoản đóng góp, khoảng 0,00062 SOL mỗi khoản, nên một chiến dịch 10.000 người cần hơn 6 SOL. Nếu quy mô đó thành hiện thực, hướng xử lý là gộp đóng góp nhỏ theo cây Merkle thay vì mở một tài khoản cho mỗi khoản.

## Việc kỹ thuật còn mở

Các lỗi nhỏ đã biết, không chặn cổng nào.

| Nơi | Vấn đề |
|---|---|
| Giao diện | Sau khi gửi minh chứng, bảng cột mốc của người tạo đôi khi tự đóng, phải mở lại mới thấy "Đề nghị giải ngân" (ghi nhận 2026-11-21, chưa kiểm lại) |
| Giao diện | Vài trang khai phông `'Be Vietnam Pro'`, nhưng chỉ nạp phông dưới tên `'Rise AI Approved Be Vietnam Pro'`, nên các trang đó hiện bằng phông dự phòng |
| Giám sát | Ghi chú do AI viết (mặc định tắt) còn bằng tiếng Anh, vì bộ lọc từ buộc tội mới chỉ hiểu tiếng Anh |
| Backend | Trình duyệt ngắt kết nối giữa chừng bị ghi log mức ERROR |
| Backend | `EscrowSummary` luôn ghi "Phase 0 simulation", kể cả khi ký quỹ chạy trên Solana |
| Backend | Kiểm thử `AlertDeliveryIntegrationTest` và `OutboxRelayIntegrationTest` có thể chập chờn khi đồng hồ MySQL lệch với máy chạy test |
| Bộ mô phỏng giám sát | `SimulationRun` không gửi service key đã cấu hình |
| Dữ liệu mẫu | Chỉ có một tài khoản Admin, nên chưa thử được tất toán và điều chỉnh sổ qua giao diện |

## Rủi ro chính

| Rủi ro | Hậu quả | Cách giảm |
|---|---|---|
| Guardian và co-signer không thật sự độc lập | Luật trên chain chỉ còn hình thức | Cổng G2; công bố ai giữ vai trò |
| Lỗ hổng trong chương trình | Mất niềm tin, về sau là mất tiền | Cổng G3 trước mọi khoản tiền thật |
| Lộ khóa nền tảng | Ghi sai sổ, nhưng không chuyển tiền tới ví khác được | Xoay khóa bằng `set_platform_signers`; KMS ở G3 |
| Quyền nâng cấp nằm ở một khóa | Người giữ khóa có thể thay cả luật | Multisig hoặc bỏ quyền ở G3 |
| Quy định về gây quỹ và tài sản số | Không được phép vận hành | Ý kiến pháp lý trước G4 |
| Minh chứng giả nhưng hợp lệ về hình thức | Tiền tới đúng ví nhưng sai mục đích | Co-signer kiểm tra hồ sơ, giám sát cảnh báo, người thụ hưởng xác nhận |
