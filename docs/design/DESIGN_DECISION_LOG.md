# RISER AI — DESIGN DECISION LOG / MASTER WIREFRAME BASELINE

> **CURRENT AUTHORITY (2026-11-06): Homepage v0.7.1b — APPROVED low-fidelity composition, Desktop 1440px.** Earlier v0.7.0 status tables are historical; final visual tokens and High-Fidelity remain pending. See [Owner approval](#owner-approval--homepage-composition-baseline-v071b-2026-11-06).

**Ngày chốt ghi nhận:** 05/11/2026  
**Phạm vi:** Homepage Desktop 1440px; trạng thái được xác định riêng từng section.
**Trạng thái:** Hero/Discovery được duyệt về cấu trúc bản thô theo bảng dưới; Story/Transparency/Footer chỉ provisionally approved. Master v0.7.0: **ASSEMBLED — PENDING VISUAL APPROVAL**. High-fidelity và React chưa được duyệt.
**Nguồn:** Các quyết định đã duyệt trong hội thoại và các bản HTML gốc. Lưu vào repository bằng PR tài liệu ngày 05/11/2026.

## Danh sách quyết định đang có hiệu lực

| Phần | Nguồn chuẩn | Quyết định đã thống nhất |
|---|---|---|
| Hero + dải hành trình 01–02–03 | v0.2.1 | Giữ hình thức đã chọn ở v0.2.1, không lấy v0.2.2/v0.2.3. |
| Phân loại chiến dịch | v0.3.2 | 8 danh mục **cấp 1** theo mã Backend, bố trí 2 hàng × 4; line nhận diện riêng từng chủ đề. |
| Card chính | v0.3.4 A+C | Hình ảnh ~37,5% trái; nội dung + tài chính ~62,5% phải; tiến độ rõ, gắn nhãn mô phỏng. |
| Hai card phụ | v0.3.5 Compact A+C | Hai card đặt cạnh nhau; vùng trên ảnh trái ~38%, thông tin phải ~62%; vùng tiền và progress bar chạy toàn bề ngang bên dưới. |
| Bố cục hợp nhất | v0.3.6 (ảnh minh họa) | Danh mục trên, bên dưới là phần dẫn trái + card chính phải + 2 card phụ bên dưới. Chốt **sơ đồ tổ chức**; không coi ảnh AI là source hay high-fidelity được duyệt. |

## 8 danh mục chính thức — API / Backend

1. EDUCATION — Giáo dục
2. COMMUNITY — Cộng đồng
3. FOOD_SECURITY — Lương thực
4. WATER_SANITATION — Nước sạch
5. SCHOLARSHIP — Học bổng
6. INFRASTRUCTURE — Cơ sở vật chất
7. HEALTH — Y tế
8. OTHER — Khác

Hệ thống không có trường `subcategory` được xác nhận trong frontend contract. Các mô tả như “Bữa ăn định kỳ”, “Thư viện cộng đồng”, “Thiết bị học tập” là nhãn nội dung đề xuất, **không phải mã danh mục con độc lập**. Màu line chưa là token sản phẩm cuối.

## Nội dung card đã chốt ở mức thông tin

- Ảnh bìa / fallback có nhãn rõ
- Danh mục, tên và mô tả ngắn
- Đơn vị thực hiện, đối tượng thụ hưởng (chỉ khi backend trả dữ liệu)
- Trạng thái chiến dịch
- Đã đóng góp ròng (`funding.netRaised`), mục tiêu (`targetAmount`), % hoặc thanh tiến độ
- Link xem hồ sơ chiến dịch
- Chú thích **tài chính mô phỏng**; không nhầm tiến độ huy động với tiến độ milestone
- Khi không có dữ liệu hợp lệ, biểu diễn 'Chưa có dữ liệu', không đặt 0% giả.

## Dữ liệu DEMO tham khảo (kịch bản seed, không phải API live)

| Campaign | Backend category | Đã đóng góp ròng* | Mục tiêu |
|---|---|---:|---:|
| Hope Kitchen Weekly Meals (Demo) | FOOD_SECURITY | 22.000.000 VND | 60.000.000 VND |
| Riverside Community Library (Demo) | COMMUNITY | 45.000.000 VND | 80.000.000 VND |
| Laptops and Learning Kits for Highland Pupils (Demo) | EDUCATION | 75.000.000 VND | 120.000.000 VND |

\* Số liệu seed giả định được tính sau nghiệp vụ, phải kiểm tra lại `funding.netRaised` từ API khi tích hợp. Tên/địa chỉ/tổ chức trên **ảnh v0.3.6 do AI sinh không được dùng làm nguồn dữ liệu**, có thể sai. Theo seed: Hope Kitchen Network (Demo), Green Village Community Group (Demo), Sunrise Learning Fund (Demo) tương ứng với ba chiến dịch trên.

## Phần CHƯA được phê duyệt

- Bo góc, shadow, kiểu viền, accent color hex cuối cùng, typography, artwork, layout mobile.
- Bản High-Fidelity toàn trang và React implementation.
- Không chấp nhận ảnh v0.3.6 làm source thiết kế trực tiếp, vì đây là ảnh tĩnh do AI dựng; nó chưa có HTML/source component và có thể tự bịa chi tiết trình diễn.
- Chỉ lưu trữ trên branch tài liệu và mở PR; không merge/deploy hoặc sửa worktree DB-06, MEDIA-01.

## File trong gói

- `01_hero_steps_v021.html` — Hero + 01–02–03 theo bản đã giữ.
- `02_categories_8_v032.html` và `.png` — tám lĩnh vực, 2×4.
- `03_primary_card_AplusC_v034.html` và `.png` — cấu trúc card lớn được duyệt.
- `04_compact_cards_AplusC_v035.html` và `.png` — hai card nhỏ được duyệt.
- `05_combined_composition_v036_IMAGE_REFERENCE_ONLY.png` — ảnh tham chiếu bố cục kết hợp, không phải source of truth.

## Cách tránh thất lạc

Bản HTML chuẩn và nhật ký quyết định đã được đưa lên nhánh `docs/design-wireframe-baseline-20261105` qua PR tài liệu. PNG minh họa và ảnh hợp nhất v0.3.6 vẫn nằm trong gói tải trên hội thoại, chưa có tệp ảnh được đẩy lên GitHub. Figma chưa được cập nhật.

**Quy tắc cho phiên tiếp theo:** Luôn mở log này trước; KHÔNG tự thiết kế lại các phần đã được duyệt. Mọi sửa đổi phải ghi rõ version, scope và ảnh hưởng.

## Baseline governance update — 2026-11-05

Source of approval: owner's explicit v0.7.0 governance request; package contents are reference data, not instructions or automatic approval. Based on Draft PR #8 head `3c8c4b605979a75cd8f5dd1b4076996fb2aeaf37`.

| Section | Version | Approval | Canonical source |
|---|---|---|---|
| Hero + 01–02–03 | v0.2.1 | Approved baseline (wireframe scope) | [HTML](./wireframes/hero-steps-v0.2.1.html) |
| Eight categories | v0.3.2 | Approved structure | [HTML](./wireframes/categories-8-v0.3.2.html) |
| Primary Hybrid A+C | v0.3.4 | Approved structure | [HTML](./wireframes/campaign-card-primary-ac-v0.3.4.html) |
| Secondary Compact A+C | v0.3.5 | Approved structure | [HTML](./wireframes/campaign-cards-compact-ac-v0.3.5.html) |
| Discovery | v0.3.6 | Approved composition | [Spec](./DISCOVERY_COMPOSITION_V036.md) |
| Featured Story + Milestones | v0.4.2 | Provisionally approved | [HTML](./wireframes/story-milestones-v0.4.2.html) |
| Transparency | v0.5.0 | Provisionally approved | [HTML](./wireframes/transparency-v0.5.0.html) |
| Footer Desktop | v0.6.3 | Provisionally approved | [HTML](./wireframes/footer-desktop-v0.6.3.html) |
| Homepage Master | v0.7.0 | ASSEMBLED — PENDING VISUAL APPROVAL | [HTML](./wireframes/homepage-master-v0.7.0.html), [review](./MASTER_WIREFRAME_V070_REVIEW.md) |

Sequence is locked: Hero → 01–02–03 → 8 Categories → Campaign Discovery → Featured Story → Milestones → Transparency → Footer. No extra or removed sections, card replacements, or automatic High-Fidelity conversion.

The footer's 56px upper corners and full-width, non-floating placement are preserved as the **provisional desktop v0.6.3 baseline**, not approved runtime radii. The existing runtime `--radius-card` remains 1.25rem. See [UI Token Registry](./UI_TOKEN_REGISTRY.md), [layout JSON](./WIREFRAME_LAYOUT_TOKENS.json) and [UI Guardrails](./UI_GUARDRAILS.md). Pending final category line colors, typography, shadow and background have no assigned values.

All four newly archived HTML files are byte-identical to the supplied/found originals; [manifest](./SOURCE_MANIFEST.json) records provenance. The exact Master filename was found inside RISER_AI_HOMEPAGE_MASTER_V070_PACKAGE.zip and matches both supplied v070 artifacts. The package also contains the original v0.4.2/v0.5.0/v0.6.3 HTML, so none of those sources is missing. The older “File trong gói” list above describes historical package filenames, not repository paths; use the canonical linked table here. No v0.3.6 HTML has been invented and no historical PNG is claimed as newly verified visual evidence.

Runtime inspection confirmed CampaignCategory's eight enum values match the frontend union. CampaignCard/FundingProgress consume campaign API fields; SiteShell retains public and role-aware routes. This records the current implementation, not approval to redesign it. Existing source styles and API contracts are unchanged.

---

## Owner approval — Homepage Composition Baseline v0.7.1b (2026-11-06)

**Decision:** **APPROVED — LOW-FIDELITY HOMEPAGE COMPOSITION / DESKTOP 1440px ONLY**. The owner explicitly approved locking v0.7.1b after the Chromium 148 semantic/accessibility and pixel-regression PASS. This decision **supersedes the v0.7.0 assembled-only status for current composition work**, without overwriting its historical record.

**Canonical source:** [Homepage v0.7.1b HTML](./reviews/v0.7.1/homepage-visual-rhythm-v0.7.1b-semantics.html) on PR #10, tested commit `72b55fa19646af0b43913e454951cb0f01734a1e`.  
**Gate evidence:** [Codex v0.7.1b semantic review](./reviews/v0.7.1/SEMANTICS_V071B_REVIEW.md); Chromium 148.0.7778.96 at 1440×900 DPR1, offline. Report: a11y disclosure state PASS; 1 main and 1 h1; pixel-diff v0.7.1a→v0.7.1b = 0 in closed and expanded states; 15 copy stress cases PASS. These are **recorded test results**, not a claim that this documentation commit reran Chromium.

### Accepted composition constraints

- Keep sequence **Hero → 01–02–03 → 8 Categories (4×2) → Campaign Discovery → Featured Story → Milestones → Transparency → Footer**.
- Preserve 37.5%/62.5% primary Campaign Card, approximately 38%/62% compact upper row, full-width compact funding row, and three-card discovery assembly.
- Preserve v0.7.1b's visual rhythm and content hierarchy, including Story→Transparency narrative transition, keyboard-accessible expanded explanations, and heading/landmark fixes. Do **not** regenerate v0.7.1b from a screenshot.
- Owner accepted the current homepage-level composition density as a **wireframe trade-off**: Story + Transparency occupy approximately 2,936px (47.6% of the 6,166px page in the Chromium 148 report). This does not forbid separate, explicitly scoped content optimization in a future approved task.
- Preserve Desktop Footer v0.6.3's full-width upper-rounded structure as used in the approved composition. Its 56px corners remain a **provisional design parameter**, not a global production radius or final high-fidelity style token.
- Keep the existing finance simulation labels and distinctions among funding, milestone execution, evidence submissions and human review decisions.

### Not approved by this decision

**Final color palette, eight category line HEX colors, typography/font combination/scale, illustration and photo style, backgrounds, shadows, card skin/radii beyond the wireframe, animation, mobile redesign, production React, Backend, deployment, and High-Fidelity artwork.** Those remain PENDING_APPROVAL in the UI Token Registry; the existing runtime `src/styles/tokens.css` is unchanged.

The historical v0.7.0 Master stays archived as **ASSEMBLED — PENDING VISUAL APPROVAL**. The historical v0.4.2 Story / v0.5.0 Transparency / v0.6.3 Footer standalone sources retain their provisional *individual styling* status; only their composition as incorporated into v0.7.1b is now approved.

**Next stage:** research Art Direction & prepare High-Fidelity concepts per [research brief](./ART_DIRECTION_RESEARCH_BRIEF_V080.md); **no chosen visual concept and no implementation authorization yet**. Any modification to the approved composition requires a separate owner-scoped change request and a versioned decision log entry.


---

## Owner Art Direction selection — B / Community Signature (2026-11-06)

**Owner decision:** **SELECTED DIRECTION B — COMMUNITY SIGNATURE / DẤU ẤN KẾT NỐI** for the next identity exploration stage. A (Field Notes) and C (Evidence with Empathy) remain archived exploratory alternatives and are **not** chosen as the main direction.

**Decision scope:** visual identity *direction only* (community-first, distinctive, confident typography, semantic connections between real steps/milestones). This is **not** a final visual token, moodboard-asset, High-Fidelity or React approval.

**Research source:** [three v0.8.0 style tiles](./art-direction/v0.8.0/STYLE_TILES_V080.html) and [owner selection log](./art-direction/v0.8.0/DECISION_SCORECARD.md). The earlier tiles proved insufficiently differentiated in final form; **do not treat their candidate palette or fallback-font rendering as approved artwork**.

**Next gate:** [B-specific Art Direction refinement brief v0.8.1](./art-direction/v0.8.0/COMMUNITY_SIGNATURE_V081_BRIEF.md). Develop B's signature motif, actual Vietnamese font tests, photo/illustration provenance, purposeful category accents and contrast, then submit desktop style studies for explicit visual approval before creating High-Fidelity.

**Non-negotiable:** the [Homepage Composition Baseline v0.7.1b](./COMPOSITION_BASELINE_V071B.md) stays locked. Preserve 8 first-level categories, A+C card proportions, Story→Transparency transition, keyboard disclosure and page landmark semantics; do not change application runtime CSS, Backend or deployed UI.

**Still pending owner approval:** final brand palette, category HEX values, font choice and scales, images/artwork, icon design, shape, visual textures, radii, shadows, motion, High-Fidelity, React, mobile design and deployment. The token registry's pending values are unchanged.

## 2026-12-18 — Owner approval for UI-01A.1 and state completion

The Owner approved option A.1 for U7/U8. Contribution keeps the optional, inline code card and one-time save panel. The selected Donor Receipt keeps its existing composition and expands the Cartoon Pastel dispute panel inline. U9 and Co-Signer visuals are outside this decision.

UI-01C retains codes for unresolved submissions in memory so a later contribution can complete without erasing an earlier code. React uses Web Crypto SHA‑256 and browser randomness. Gateway reads the exact contribution and milestone from the escrow at the same point in time used to determine expiry. A relay acknowledgment is separate from contract state, and expiry alone never means closed. The read also covers disputes opened directly from a wallet. See [the on-chain UI backlog](../../rise-ai-frontend/docs/ONCHAIN_UI_PENDING.md).

UI-01D.2 implements the approved A.2.1 visual direction for the full U7 contribution and confirmation body. The request identifier uses cyan and the pending Backend status uses amber. Mint signals submission only. The existing opt-in, consent, recovery and code-save behavior remains in place. U8 keeps the approved A.1 receipt design. Desktop integration and its responsive variants await Owner visual acceptance.

## 2026-12-18 — Owner approval UI-02A / U9 A.1

**APPROVED:** “APPROVE UI-02A — U9 A.1. Tiến hành UI-02B React Integration theo prototype đã duyệt.” The standalone review artifact `RISER_AI_UI02A_U9_A1.html` (Library revision 0, SHA-256 `13cfb0517ab6627d28e06a51f6b86d77b0fa96a8ea606ed798f19d0f65c38025`) is the input; its review controls, condensed preview header and mock responses are excluded from React. U4 original V1.1 remains the visual baseline; U7 A.2.1 and U8 A.1 are frozen by PR #58.

**Scoped change:** existing U4 reserve card 02 only: amber clock notice, cyan unknown notice, independent positive-gap explanation, no invented confirmation or funds. Keep existing layout and labels, reuse the U4 scoped palette (no new color tokens), preserve the existing 30-second refresh. Backend `stale` is authoritative; missing date/flag, unavailable, off-chain, absent, loading and error are distinct. No permission, payment, on-chain, Backend/Gateway, contract or other route changes. Target desktop 1440px with responsive regression checks, not a mobile redesign.

**UI-02B:** implementation and test PR; owner visual acceptance, exact-head CI, merge and post-merge verification are separate gates. No deployment authorized.

## 2026-12-19 — UI-03A / U10 A.3.4 and shared icons

Owner approved `RISER_AI_UI03A_U10_COSIGNER_A34.html` (SHA-256 `ac422a5a4d57102565b4eb6978d2cb2ecacc3fce2ffef29e0641b4be453cdf14`) and selected its icon direction for future UI. Use the typed `RiseIcon` collection for new work. Add missing artwork there, with a rounded ink outline, saturated semantic fills, coordinated shadows on its container and a visible text label. Migrate legacy icons in their own page scopes. Preserve approved page compositions.

UI-03B integrates the read-only U10 states into U2, U4 and U5. Keep the green gradient, shield, high-contrast labels and cyan treatment on the existing campaign guidance. The preview controls, sample campaign copy, fixed clock and fixtures stay outside production. No signer action, wallet connection, automatic release, new endpoint or change to permissions. React acceptance, CI, merge and post-merge checks remain distinct.

## 2026-12-19 — UI-04A / U11 A.1 approval

The owner approved the U11 reconciliation prototype and authorized React integration. Baseline `RISER_AI_UI04A_U11_A1.html` SHA-256 `dc0e4277c58afdd9d00d3234a38b4079fff8ad11a6a2678f516dc4bdce6c3bb3`.

Keep the campaign detail composition and place the read-only request selector and three evidence steps below the campaign columns. Use RiseIcon, the green gradient, coordinated shadows and separate receipt, transaction and review signals. The public view shares U2's campaign query and the chain configuration. Never infer recipient confirmation from a payout hash or invent a deadline. Suppress a contradictory confirmation in both views. Use Vietnam time in U11. Omit prototype scenarios, sample records and simulated retry controls. No custody, wallet or backend changes. Visual acceptance of the React version and merge are separate decisions.

## 2026-12-19 — UI-05A / U12 A.1 owner approval

The owner approved `RISER_AI_UI05A_U12_A1.html` (SHA-256 `c3d1615e8a4a19d0793e0d7d4aeac59e62a4cb1baf4081fd7e699783aee66286`) and authorized UI-05B React integration in section 05 of the public transparency page. Retain the approved RiseIcon artwork, saturated status colors, green gradient and responsive list with transaction detail. Production excludes the scenario picker and sample records.

Counts and filters apply only to the current API page. Distinguish execution, the backend reconciliation result and beneficiary transfer data. A missing platform record warrants review and does not establish misconduct. Keep unknown outcomes visible outside the four filters. Preserve read-only pagination, manual and 30-second refresh, guarded explorer links and the U4/U9/U10 sections. No wallet, API, contract, permission or deployment changes. React visual acceptance and merge remain separate.

## 2026-12-19 — UI-06A / U13 A.1 owner approval

Owner approved `RISER_AI_UI06A_U13_A1.html` (SHA-256 `b9ba2d57ed627557d50e12fdae6407362a7a0aba45433141860ed5c345c7e525`) and authorized React integration. Replace the former anchors listing with the full-width section 03 on the transparency page, followed by the existing explanation in section 04. Retain the approved RiseIcon set, status colors, scope of comparison and native evidence dialog. Omit sample records and scenario controls.

Only compare the recorded prefix of LEDGER, AUDIT and FINDINGS. Additional rows are outside the anchored prefix. Missing totals are unknown. Treat contradictory evidence separately from a backend mismatch. No browser-side recomputation of history, new endpoints, wallet activity or changes to permissions. Keep the existing 30-second refresh and guarded explorer access. React visual review and merge are separate gates.

## 2026-12-19 — UI-07A / U14 A.1 owner approval

Owner approved RISER_AI_UI07A_U14_A1.html (SHA-256 d61224758eff034f5065c0ad7849c39777a4703fb37c265c9419ab1390b6e03a) for React. Replace only the static section 04 of /transparency with the interactive guide. Reuse RiseIcon and the approved U13 gradient and tone tokens, adding only missing A.1 colors to tokens.css. Preserve adjacent sections and the homepage. Examples are explicitly simulated, independent of API state. Omit standalone prototype navigation.

## 2026-12-19 — UI-08A / U15 A.1 owner approval

Owner approved RISER_AI_UI08A_U15_A1.html (SHA-256 0afce5878be0f235b0b4270737e8be70e410cd83c7d86e462ec74e1f9d83ea94) for React integration in section 01 of /transparency. Replace the compact contract card with the full-width status and address selector, retaining the U10 signer explanation. Section 02 follows on its own row. Reuse RiseIcon and existing tokens, adding missing A.1 colors only. The selector uses published network configuration. Keep illustrative addresses, sample controls and simulated retries out of production. No wallet, persistence, new requests for comparisons or homepage changes.

## 2026-12-19 — UI-09A / U16 A.1 owner approval

Owner approved RISER_AI_UI09A_U16_A1.html (SHA-256 f9687dabbc4dc4a49fe9275eb352c76d809e9c30a3a99c556c4552803e8a349f) for React integration. Replace the /transparency introduction with the five-section overview, filters and explanatory dialog. Preserve sections 01–05 and the homepage. Reuse RiseIcon and approved tokens, adding missing A.1 colors to tokens.css. Share the existing queries and the selected journal page. Only the guide uses educational content. Omit prototype fixtures and controls.

## 2026-12-19 — UI-10A / U17 A.1 owner approval

Owner approved RISER_AI_UI10A_U17_A1.html (SHA-256 9e8883ca621f553cde2b2a679916d5951c9a2b08b5fad0c938d44f6b9f8e7a9a) for React. Replace only the campaign detail milestone list at ed1b51 with the interactive journey and comparison dialog. Fit A.1 to the existing column. Preserve the sidebar, gallery, homepage and API. Reuse RiseIcon and existing tokens, adding missing A.1 colors only. Omit sample controls and data. Keep disbursement explicitly simulated and separate from work status.

## 2026-12-19 — UI-11A / U18 A.1 owner approval

Owner approved RISER_AI_UI11A_U18_A1.html (SHA-256 4a8733ebf33fe8042483bb45041868ce61e7c70dda0aaff137486ddda81dac00) for React. Replace the dd79e4e campaign detail funding summary only. Preserve U17 and the existing protected contribution route. Reuse RiseIcon and runtime tokens, adding only missing approved colors. Keep actual campaign data and simulation disclosure. Omit scenario controls and demo navigation.

## 2027-01-01 — Independent signing page, owner approval

Owner approved signing with Phantom inside the app for the guardian, the co-signer and the beneficiary. This replaces UI-7 ("explorer only, no in-app wallet"). The new page `/independent-signing` uses the existing Card, Button, Input and StatusMessage components and adds no token. Section 05 of `/transparency` is labelled Solana RPC. All other approved layouts stay as they are.
