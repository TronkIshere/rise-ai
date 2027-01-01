<p align="center"><img src="pics/banner.jpg" alt="Rise AI: từ thiện minh bạch trên Solana. Xong việc nào, mở tiền việc đó. Solana giữ luật giải ngân, người góp chặn được tiền, AI soi dấu hiệu lạ. Bên phải là giao diện thật với chiến dịch mẫu."></p>

<p align="center">
<img src="https://img.shields.io/badge/Blockchain-Solana%20devnet-0B3528?style=for-the-badge" alt="Blockchain: Solana devnet">
<img src="https://img.shields.io/badge/Ch%C6%B0%C6%A1ng%20tr%C3%ACnh-Anchor-1F6B4A?style=for-the-badge" alt="Chương trình: Anchor">
<img src="https://img.shields.io/badge/Backend-Spring%20Boot-2F8F68?style=for-the-badge" alt="Backend: Spring Boot">
<img src="https://img.shields.io/badge/Giao%20di%E1%BB%87n-React-B34A1E?style=for-the-badge" alt="Giao diện: React">
</p>

<h3 align="center">Lòng tốt, có bằng chứng. Nền tảng đề nghị, Solana quyết định có giải ngân hay không.</h3>

<p align="center">
<a href="https://explorer.solana.com/address/Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV?cluster=devnet"><b>Xem chương trình trên Explorer</b></a> ·
<a href="#xem-một-khoản-giải-ngân-bị-chặn-rồi-được-trả">Giao dịch thật</a> ·
<a href="#solana-được-dùng-thế-nào">Cách dùng Solana</a> ·
<a href="#ảnh-giao-diện">Giao diện</a> ·
<a href="#kiến-trúc">Kiến trúc</a> ·
<a href="#chạy-thử">Chạy thử</a> ·
<a href="docs/ROADMAP.md">Lộ trình</a> ·
<a href="docs/INDEX.md">Tài liệu</a>
</p>

https://github.com/user-attachments/assets/e0c6260c-abf0-4e80-9fc3-eb82e1f4502e

Video 1 phút 46 giây, tiếng Việt. Có thêm [bản Full HD](https://github.com/TronkIshere/rise-ai/releases/download/video-gioi-thieu/Video_RiseAI.mp4). Giao dịch bị từ chối trong video là giao dịch thật trên Solana devnet; chiếc thùng là hình minh họa, giọng đọc do máy tạo. Nhạc: "Discovery" của [Scott Buckley](https://www.scottbuckley.com.au), giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), đã cắt ghép.

---

## Dự án làm gì

**Gây quỹ từ thiện theo cột mốc, nơi luật giải ngân do một chương trình trên Solana tự thực thi, kể cả với chính nền tảng.**

Người quyên góp thường chỉ thấy tổng số tiền và một lời hứa. Rise AI chia chiến dịch thành các cột mốc và khóa tiền theo từng cột mốc. Muốn giải ngân phải có minh chứng được chấp nhận, một bên độc lập đồng ký và một khoảng thời gian công khai để phản đối. Nền tảng đề nghị, nhưng không tự mình chuyển được tiền.

> **Môi trường mô phỏng, không có tiền thật.** rVND là token biên nhận (1 đơn vị = 0,01 VND), chạy trên Solana devnet. Mainnet bị từ chối. Chương trình chưa được kiểm toán độc lập. Giám sát AI chỉ cảnh báo, không duyệt, chặn hay giải ngân.

## Xem một khoản giải ngân bị chặn rồi được trả

Lượt chạy thật trên devnet ngày 2027-01-01, giờ Việt Nam. Mỗi dòng mở được trên Explorer.

| Giờ | Ai ký | Việc | Giao dịch |
|---|---|---|---|
| 21:38 | Nền tảng | Giữ chỗ 40.000.000 VND cho cột mốc 1 | [`3vKvC4CA…`](https://explorer.solana.com/tx/3vKvC4CAqFjvhADrxtiPDZxk7fGyw5m4PyLmtzskHUx31EYwNQTv73RCvovmoged6N6NMJyRcPiKK2ST82oskjWs?cluster=devnet) |
| 21:40 | **Co-signer** | Đồng ký | [`hcUVsufq…`](https://explorer.solana.com/tx/hcUVsufqfWtQLo2VJpTkb6XeYDqrxkBkVuQbWJr7c6igvcpafHTTJVcdo3FGJDiH7fR6nUezBegb1LH7aWDoWRz?cluster=devnet) |
| 21:40 | Nền tảng | Mở cửa sổ phản đối 2 phút | [`gRQE8zAP…`](https://explorer.solana.com/tx/gRQE8zAP2qT4RHGQ2bPgBnwsdLgv9i2Z78AQsWzSWBGmaKuwVXHGcPJKz8HvTxFn8wV4LqeS96qshhows34W41j?cluster=devnet) |
| 21:40 | **Guardian** | Đặt lệnh giữ | [`5TxVCChy…`](https://explorer.solana.com/tx/5TxVCChyrVu8d22YnNxFbVBU4gAPPDYuthdPh5hQN1kkhTM74un3TuSC5sEYvyJzPTyufevz3hSmc2AmM1ysRynQ?cluster=devnet) |
| 21:42 | Một ví bất kỳ | Giải ngân khi đã hết cửa sổ: **bị từ chối, `MilestoneHeld`** | [`5tdMWjuT…`](https://explorer.solana.com/tx/5tdMWjuTsinxBGGdxVjsi43cnpBcyVphEzrii7nGHqQA2qQNepdnMGpF9DhB5DbT4PoZfk5BcTbY1WmbkkHbJ1qT?cluster=devnet) |
| 21:44 | **Guardian** | Gỡ lệnh giữ | [`G3Sw7vAz…`](https://explorer.solana.com/tx/G3Sw7vAzm2VdBsPZNcU1NJ5334ZPUcNYdRChzww8dXKdJ82xMTLUw8AZV9So5cCXcfSQHqVW8kn5HHo5LktvMPZ?cluster=devnet) |
| 21:44 | Nền tảng | Giải ngân thành công tới ví thụ hưởng | [`4fiJgJGF…`](https://explorer.solana.com/tx/4fiJgJGFouA6USVnNVjTyPF7SfkpKpz4zFFqnqQSNxomw5kvtKryBUWqbHi6T19Yv6KZNUMFph2TCMJrzV3CYxA2?cluster=devnet) |
| 21:44 | **Người thụ hưởng** | Xác nhận đã nhận | [`Znikb3vD…`](https://explorer.solana.com/tx/Znikb3vDYzhsRFZSnSSTd2Epk5y1EttTZm5nqwYCwtwCy9nupxfZsN7MJ4nez1FxaipnsLyLg1gwKzk3pcPNpcq?cluster=devnet) |

Dòng bị từ chối là điểm chính: cửa sổ đã hết và co-signer đã đồng ý, nhưng lệnh giữ của guardian vẫn chặn được tiền. Ở một chiến dịch khác, mã phản đối của người quyên góp cũng chặn một cột mốc: [`2WiM2wyS…`](https://explorer.solana.com/tx/2WiM2wySsHsvhPWrNBsRxeTY8JMTcPjnTEKU2DavSEGBxDQyeX3Zjh6dKoYfRJWkXr7f8Kyz5CKXsuCL18zApLgz?cluster=devnet).

Trong cả lượt chạy, trung bình **4,0 giây** từ lúc ký tới khi giao dịch được chốt, và không giao dịch nào hết hạn phải ký lại. [Toàn bộ bằng chứng, số đo và giới hạn](docs/solana-devnet-run.md)

## Ba điểm khác biệt

1. **Nền tảng không thể tự ý giải ngân.** Chương trình đòi minh chứng đã chấp nhận, chữ ký của co-signer, ví duyệt khác ví đề nghị và hết cửa sổ phản đối. Tiền chỉ tới được ví người thụ hưởng đã cố định lúc mở chiến dịch: [`disbursement.rs`](rise-ai-solana/onchain/programs/campaign-escrow/src/instructions/disbursement.rs).
2. **Bên giám hộ độc lập có quyền chặn.** Guardian giữ một cột mốc tối đa 14 ngày và xác nhận số dư ngân hàng. Nền tảng không gỡ được lệnh giữ và không thay được guardian: [`guardian.rs`](rise-ai-solana/onchain/programs/campaign-escrow/src/instructions/guardian.rs).
3. **Người quyên góp tự chặn được mà không cần ví.** Mã bí mật trên biên nhận mở một tranh chấp 7 ngày trên chain. Ai cũng gửi hộ được nên nền tảng không ém được, và nền tảng cũng không đóng được: [`donor_dispute.rs`](rise-ai-solana/onchain/programs/campaign-escrow/src/instructions/donor_dispute.rs).

## Luật của một khoản giải ngân

![Luồng đóng góp đến giải ngân](docs/architecture/release-flow.png)

| Bước | Ai ký | Điều chương trình kiểm tra |
|---|---|---|
| 1. Ghi nhận đóng góp, đúc rVND vào kho | Nền tảng | Mỗi khoản chỉ ghi được một lần |
| 2. Neo hash minh chứng và quyết định duyệt | Nền tảng | Minh chứng thuộc đúng cột mốc |
| 3. Giữ chỗ số tiền | Nền tảng, ví operator | Không vượt ngân sách cột mốc |
| 4. Đồng ký | **Co-signer độc lập**, bằng Phantom | Đúng yêu cầu, đúng ví |
| 5. Mở cửa sổ phản đối | Nền tảng, ví approver | Đã đồng ký, có minh chứng, không bị chặn |
| 6. Phản đối, nếu có | **Guardian** hoặc **người quyên góp** | Nền tảng không gỡ được |
| 7. Giải ngân | Bất kỳ ai | Hết cửa sổ, không bị chặn, đúng ví thụ hưởng |
| 8. Ghi mã chuyển khoản, rồi xác nhận đã nhận | Nền tảng, rồi **người thụ hưởng** | Chỉ ví thụ hưởng xác nhận được |

## Xem hoặc kiểm chứng

| Bạn muốn | Mở | Cần |
|---|---|---|
| Xem các giao dịch thật | [Chương trình trên Explorer](https://explorer.solana.com/address/Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV?cluster=devnet) và [bằng chứng lượt chạy](docs/solana-devnet-run.md) | Trình duyệt |
| Đọc luật giải ngân | [Mã chương trình](rise-ai-solana/onchain/programs/campaign-escrow/src) và [IDL](rise-ai-solana/idl/campaign_escrow.json) | Không cần gì |
| So mã trên chain với mã nguồn | [Lệnh dump và so hash](rise-ai-solana/README.md#deploy-your-own) | Solana CLI, Anchor |
| Chạy cả ứng dụng | [Chạy thử](#chạy-thử) | Docker, hoặc JDK 21, Node và MySQL |

## Solana được dùng thế nào

| Điểm mạnh của Solana | Rise AI dùng để |
|---|---|
| Địa chỉ suy ra từ chương trình (PDA) | Mỗi khoản đóng góp, minh chứng, yêu cầu và tranh chấp có một tài khoản riêng, địa chỉ tính từ UUID của backend. Địa chỉ chỉ tạo được một lần nên lệnh gửi trùng không bị tính hai lần |
| Token-2022 | rVND mang sẵn tên và ký hiệu trong token. Chỉ chương trình đúc và đốt được, không có ví kho bạc |
| Giao dịch nguyên tử | Một giao dịch mở cả chiến dịch, tối đa 32 cột mốc |
| Phí thấp | 5.000 lamport mỗi chữ ký, nên từng bước của từng yêu cầu đều thành bản ghi công khai |
| Chốt sổ trong vài giây | Backend chỉ ghi "đã giải ngân" khi giao dịch đã `finalized` |
| Wallet Standard | Guardian, co-signer và người thụ hưởng ký từ ví riêng, ví dụ Phantom, ngay trên trang `/independent-signing`; khóa của họ không đi qua nền tảng. Lượt chạy trên dùng ví thử theo chuẩn này, chưa thử với tiện ích Phantom |
| Lịch sử RPC công khai | Trang `/transparency` đối chiếu mọi giao dịch của chương trình và gắn cờ giao dịch nền tảng ký mà sổ không có |

**Triển khai trên devnet (2027-01-01)**

| Thành phần | Địa chỉ |
|---|---|
| Chương trình `campaign_escrow` (Anchor) | [`Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV`](https://explorer.solana.com/address/Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV?cluster=devnet) |
| Token rVND (Token-2022, 2 chữ số thập phân) | [`2qUnRRbhGLKdiYQ6trfQtghUYoCPaoEjUnHNwwFhva9y`](https://explorer.solana.com/address/2qUnRRbhGLKdiYQ6trfQtghUYoCPaoEjUnHNwwFhva9y?cluster=devnet) |
| Giao dịch khởi tạo | [`yWbsdXbo…Jz5Kar`](https://explorer.solana.com/tx/yWbsdXboyqmVkhqsL4DLWaBNbFVZw9HY15KiKY232Hg76rJVrHgdQSdQNWBgQ49HZy9BzdBDuUw89V1gTJz5Kar?cluster=devnet) |
| Mã nhị phân | SHA-256 `349abfcb…ee6581`, bản tải từ devnet khớp bản build |

**Chi phí.** Một chiến dịch 3 cột mốc với 100 khoản đóng góp và 3 lần giải ngân tốn khoảng **0,069 SOL**, gần như toàn bộ là tiền đặt cọc lưu trữ ([cách tính](rise-ai-solana/README.md#accounts)).

### Trên chain và ngoài chain

| Solana giữ | Backend giữ |
|---|---|
| Số rVND đang ký quỹ, giữ chỗ, đã giải ngân, đã hoàn | Nội dung chiến dịch, hồ sơ, người dùng |
| Đồng ký, cửa sổ phản đối, lệnh giữ, tranh chấp | Xét duyệt minh chứng và lý do |
| Hash của minh chứng và mã chuyển khoản | Tệp minh chứng và chứng từ |
| Xác nhận dự trữ của guardian | Sổ cái chi tiết, đối soát |
| Gốc Merkle của sổ cái, nhật ký kiểm toán và phát hiện giám sát | Các bản ghi để tính lại gốc đó |

Tên, email và tệp của người dùng không lên chain.

### Gửi đúng một lần

Lệnh lên chain được ghi trong cùng giao dịch MySQL với nghiệp vụ, nên lỗi mạng không làm mất lệnh. Gateway lưu chữ ký **trước** khi gửi; mất phản hồi thì gửi lại đúng các byte đó. Nó chỉ ký lại khi giao dịch cũ chắc chắn đã hết hạn, kiểm tra hai lần ở khối đã chốt. [Chi tiết](rise-ai-solana/README.md#the-gateway)

### Những gì chain không chứng minh

- **Minh chứng là thật.** Hash chỉ cho thấy tệp không đổi sau khi neo.
- **Số dư ngân hàng là thật**, ngoài lời xác nhận của guardian và bản sao kê họ băm.
- **Guardian và co-signer thật sự độc lập.** Trong bản demo, nhóm dự án tạo tất cả các ví. Điều đó chứng minh cơ chế, chưa chứng minh sự độc lập.
- **Chương trình không bị thay.** Trên devnet, ví admin còn quyền nâng cấp.

Cả bốn điểm đều có việc tương ứng trong [lộ trình](docs/ROADMAP.md).

## Chức năng

- **Người quyên góp:** xem chiến dịch, ghi nhận đóng góp mô phỏng, lưu mã phản đối, yêu cầu hoàn tiền, mở tranh chấp.
- **Người tạo chiến dịch:** lập tổ chức, chiến dịch và cột mốc, nộp minh chứng kèm SHA-256, đề nghị giải ngân.
- **Admin:** xác minh tổ chức, duyệt chiến dịch và minh chứng, xử lý tranh chấp và hoàn tiền, tất toán, điều chỉnh sổ cần hai người, đối soát, xem cảnh báo.
- **Guardian, co-signer, người thụ hưởng:** ký từ ví riêng trên `/independent-signing`.
- **Công chúng:** trang `/transparency` với chương trình và mạng, dự trữ, neo Merkle và nhật ký giao dịch.
- **Giám sát AI:** 8 luật tất định, ví dụ minh chứng trùng hash hay đề nghị lặp nhiều lần. Mỗi phát hiện có giải thích và cần con người xem xét. Phân tích bằng Ollama cục bộ là tùy chọn.

## Ảnh giao diện

> Hai ảnh đầu chụp ngày 2027-01-01 khi ứng dụng nối với Solana devnet, dùng chiến dịch mẫu. Ba ảnh sau chụp ngày 2027-01-02 ở chế độ mô phỏng, dùng dữ liệu mẫu.

**Chi tiết chiến dịch:** cột mốc, đồng ký độc lập, trạng thái giải ngân trên chain và xác nhận của người nhận.

<div align="center"><img src="pics/02-chi-tiet-chien-dich-onchain.jpg" alt="Chi tiết chiến dịch nối với Solana devnet" width="420"></div>

**Minh bạch:** địa chỉ chương trình và ví, chứng thực số dư, dấu ghi lịch sử và nhật ký đối chiếu giao dịch.

<div align="center"><img src="pics/04-doi-chieu-onchain.jpg" alt="Trang minh bạch nối với Solana devnet" width="420"></div>

**Trang chủ:** lĩnh vực, chiến dịch đang kêu gọi và tiến độ theo cột mốc.

<div align="center"><img src="pics/01-trang-chu.jpg" alt="Trang chủ Rise AI" width="420"></div>

**Người quyên góp:** lịch sử đóng góp, biên nhận từng khoản và yêu cầu hoàn tiền.

<div align="center"><img src="pics/03-nguoi-quyen-gop.jpg" alt="Trang người quyên góp" width="640"></div>

**Cảnh báo cho Admin:** phát hiện cần xem xét, hướng kiểm tra và tỷ lệ đúng của từng luật.

<div align="center"><img src="pics/05-admin-canh-bao-ai.jpg" alt="Trang cảnh báo giám sát của Admin" width="640"></div>

## Kiến trúc

![Kiến trúc phân hệ Rise AI](docs/architecture/system-architecture.png)

| Module | Vai trò | Công nghệ |
|---|---|---|
| [`rise-ai-solana/`](rise-ai-solana/README.md) | Chương trình ký quỹ và gateway giữ khóa nền tảng | Anchor 1.2.2, Token-2022; Spring Boot 3.5.16 |
| [`rise-ai-backend/`](rise-ai-backend/README.md) | Mọi quyết định nghiệp vụ, sổ cái chỉ ghi thêm, API công khai | Spring Boot 3.3.5, Java 21, MySQL 8.4, Flyway |
| [`rise-ai-frontend/`](rise-ai-frontend/README.md) | Giao diện và trang ký bằng Phantom | React 19, Vite 6, TypeScript, Tailwind CSS 4, `@solana/kit` |
| [`rise-ai-monitoring/`](rise-ai-monitoring/README.md) | Luật giám sát và phát hiện có giải thích | Spring Boot 3.5.15, Java 21, H2 |

- **Backend** không giữ khóa Solana nào. **Gateway** chỉ giữ ví operator và approver, không có ví admin.
- **Trình duyệt** chỉ gọi backend. Riêng trang ký độc lập gọi thẳng Solana, để chữ ký không đi qua nền tảng.
- **Ba dịch vụ Java** không chia sẻ mã hay cơ sở dữ liệu. Tắt Solana thì ứng dụng vẫn chạy với sổ MySQL.

## Chạy thử

### Cả ứng dụng, không cần ví

Cần Docker có Compose v2.17 trở lên.

```bash
cp .env.example .env     # rồi đổi mọi giá trị; .env không được commit
docker compose -p rise-ai up -d --build
```

Mở http://127.0.0.1:5174. Mặc định ký quỹ chạy trong MySQL. Tài khoản mẫu là `admin@riseai.example`, `donor1@riseai.example` và `creator3@riseai.example`, mật khẩu là giá trị `RISE_DEMO_PASSWORD` trong `.env` ([danh sách đầy đủ](rise-ai-backend/docs/demo-credentials.md)).

### Với Solana

| Cách | Hướng dẫn |
|---|---|
| Docker và devnet | [`docs/local-docker-stack.md`](docs/local-docker-stack.md#with-solana-devnet) |
| Trên máy với validator cục bộ, không Docker, không cần internet | [`rise-ai-solana/README.md`](rise-ai-solana/README.md#run-on-a-local-validator) |
| Tự triển khai chương trình của bạn | [`rise-ai-solana/README.md`](rise-ai-solana/README.md#deploy-your-own) |

### Kịch bản gợi ý

Dùng chiến dịch **"Hope Kitchen Weekly Meals (Demo)"** của `creator3`.

| # | Ai | Làm gì | Kết quả |
|---|---|---|---|
| 1 | `donor1` | **"Ghi nhận đóng góp mô phỏng"**, lưu mã phản đối | Khoản đóng góp chờ xác nhận |
| 2 | `admin` | Hàng đợi **"Đóng góp"** → xác nhận | Lệnh ghi nhận đóng góp lên chain |
| 3 | `creator3` | Cột mốc 1 → **"Gửi minh chứng"** → **"Đề nghị giải ngân"** | Hash minh chứng lên chain, tiền được giữ chỗ |
| 4 | `admin` | Chấp thuận minh chứng → phê duyệt → **"Ghi sổ giải ngân mô phỏng"** | Trạng thái chờ đồng ký |
| 5 | Co-signer | `/independent-signing` → nối Phantom → đồng ký | Cửa sổ phản đối bắt đầu, có đếm ngược |
| 6 | Guardian | Đặt lệnh giữ, xem giải ngân dừng lại, rồi gỡ | Chặn và gỡ đều hiện công khai |
| 7 | Hệ thống | Hết cửa sổ | rVND tới ví thụ hưởng, đề nghị chuyển RELEASED |
| 8 | Người thụ hưởng | `/independent-signing` → xác nhận đã nhận | Vòng giải ngân khép lại |

Bước 5, 6 và 8 cần Phantom ở chế độ devnet, với ví giữ đúng vai trò. Khi chạy không có Solana, bước 4 giải ngân ngay trong sổ MySQL.

## Kiểm thử

Kết quả chạy trên máy phát triển Windows, không dùng Docker, ngày 2027-01-01.

| Bộ kiểm thử | Lệnh | Kết quả |
|---|---|---|
| Chương trình Solana, chạy bản build trong LiteSVM | `cd rise-ai-solana/onchain && anchor build && cargo test` | 23/23 đạt |
| Gateway, đối chiếu từng lệnh với IDL | `cd rise-ai-solana && mvn test` | 31/31 đạt |
| Backend, MySQL thật | `cd rise-ai-backend && mvn test` | 221/243 đạt. 22 ca còn lại xử lý ảnh và cần thư viện `libwebp`, máy này không có |
| Frontend | `cd rise-ai-frontend && npm test` | 201/201 đạt |
| Giám sát | `cd rise-ai-monitoring && sh ./mvnw clean test` | 223 đạt ở lần chạy 2026-11-21, chưa chạy lại |

CI chạy các bộ này ở mỗi pull request ([`ci.yml`](.github/workflows/ci.yml), [`frontend-ci.yml`](.github/workflows/frontend-ci.yml)).

## Kế hoạch

| Chặng | Kết quả | Cổng để đi tiếp |
|---|---|---|
| **G0. Nền tảng** · xong | Chiến dịch, sổ cái, giám sát, giao diện | |
| **G1. Solana devnet** · đã chạy trọn, còn thử Phantom | Chương trình, gateway, trang ký độc lập | Một lượt giải ngân trọn vẹn có nhánh bị chặn (**đạt**) và một lượt ký bằng Phantom thật |
| **G2. Bên độc lập thật** · đề xuất | Hai bên ngoài giữ guardian và co-signer, demo công khai | 14 ngày không có giao dịch ngoài sổ |
| **G3. An toàn** · đề xuất | Kiểm toán, multisig, KMS, khóa quyền nâng cấp | Không còn khóa đơn lẻ nào tự duyệt được |
| **G4. Thí điểm** · đề xuất | Một tổ chức thật, hạn mức thấp | Tất toán khớp số dư ngân hàng mọi kỳ |
| **G5. Mở rộng** · hướng đi | Stablecoin, nhiều nền tảng dùng chung | Chưa lên lịch |

### Tài chính, số liệu minh họa

Rise AI không trích phần trăm từ tiền quyên góp và không phát hành token để gọi vốn. Kịch bản gốc giả định doanh thu bằng 0. Đơn vị triệu đồng, tiền đầu kỳ 600, sáu tháng cho G2 và G3:

| Kịch bản | Chi mỗi tháng | Kiểm toán | Thu mỗi tháng | Còn lại sau 6 tháng | Dự phòng cần có |
|---|---:|---:|---:|---:|---:|
| Gốc, không có thu | 70 | 120 | 0 | 60 | 60 |
| Có thu từ tháng thứ tư | 70 | 120 | 15 | 105 | 60 |
| Chi phí vượt 20% | 84 | 144 | 0 | −48 | 72 |

Chỉ ký hợp đồng kiểm toán khi đã có nguồn cho khoản đó. Kế hoạch 12 tháng, nguồn thu có thể thử, chỉ số và rủi ro: [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [`docs/INDEX.md`](docs/INDEX.md) | Mục lục toàn repo |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Lộ trình, cổng, tài chính, rủi ro |
| [`docs/solana-devnet-run.md`](docs/solana-devnet-run.md) | Giao dịch và số đo trên devnet |
| [`rise-ai-solana/README.md`](rise-ai-solana/README.md) | Chương trình, gateway, mô hình tin cậy, triển khai |
| [ADR-010](rise-ai-backend/docs/decisions/ADR-010-solana-escrow.md) | Vì sao chọn thiết kế Solana này |
| [`rise-ai-backend/docs/`](rise-ai-backend/docs/README.md) | Quy tắc nghiệp vụ, máy trạng thái, API, bảo mật |
| [`docs/ai-monitoring/`](docs/ai-monitoring/README.md) | Giám sát AI |
| [`docs/decisions-pending.md`](docs/decisions-pending.md) | Quyết định đang chờ chủ dự án |
