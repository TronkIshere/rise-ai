# UI implementation progress — updated 2026-11-11

| ID | Deliverable | State | Evidence / next gate |
|---|---|---|---|
| FE-00 | React/Vite foundation, layered structure, tokens, API subset, auth memory, public pages | MERGED — ACCEPTED | PR #1 squash merged to master c43a5d8; frontend, backend, monitor and images CI PASS on master; Windows browser smoke reported |
| FE-01 | Public home, campaign discovery (q/category/pagination), detail and milestone timeline | MERGED — ACCEPTED | PR #2 squash merged to master 3c86a804; browser smoke PASS per user; PR CI PASS. Master monitoring workflow encountered Maven distribution fetch failure after merge. |
| FE-02 | Donor PENDING simulation, personal donation/refund/dispute history & actions, dispute messages | MERGED — ACCEPTED | PR #3 squash merged to master f8e4f1d7; browser smoke PASS reported; Frontend, Backend and Monitoring CI PASS after merge |
| FE-03 | Creator organizations, campaign drafts, milestones, evidence references, disbursement proposals | MERGED — ACCEPTED | PR #4 squash merged to master 3cf0c2b6; final branch CI PASS and browser smoke reported PASS |
| FE-04 | Admin review queues, simulated escrow, reconciliation and independent approvals | MERGED — ACCEPTED | PR #5 squash merged to master 7baba935; Codex browser retest 12/12 PASS and Frontend/Backend/Monitoring/Images CI PASS after merge |
| FE-05 | Admin AI monitoring findings, independent human review, rule precision, audit logs and delivery retry | MERGED — ACCEPTED | PR #6 squash merged to master 2480b598; Codex browser 40/40 PASS, Frontend/Backend/Monitoring/Images CI PASS on master |
| FE-06 | Final cross-module E2E, same-origin local/staging frontend deployment, release smoke, rollback and operator handoff | MERGED — formal acceptance not recorded | PR #7 squash merged to master c228df34 on 2026-11-01; post-merge master CI 41333241949 and Frontend checks 41333241845 PASS. No document records an independent acceptance or a public deployment; external production deploy separately gated |
| Homepage B2 | Homepage B2 v1.3.2 React Desktop 1440px (after the FE-06 design selection) | MERGED | PR #12 merged to master 13384047 on 2026-11-08; master CI and Frontend checks PASS on that commit. Follow-up staging QA and demo-media pull requests are tracked on GitHub |

The source tree was reviewed against Rise AI master and the separate Advanced-Web-Programming frontend reference. The previous FE-00 package used a stale duplicate OpenAPI snapshot; this branch references the backend contract directly.

**FE-00 to FE-05 accepted and merged. FE-06 merged via PR #7 (c228df34, 2026-11-01)**; no independent acceptance is recorded yet. The agreed community-first non-SaaS **UI/UX audit, multi-concept design selection and visual rework take place only after FE-06**, not during FE-05/FE-06. All financial actions remain simulated.

## FE-06 P1 Creator disbursement correction — 2026-11-02

The [independent acceptance report on ce9360b](https://github.com/TronkIshere/rise-ai/pull/7#issuecomment-6561117140) reproduced a missing Creator request form: the real milestone response omitted optional `evidenceCount` although the evidence endpoint returned one record. The form now uses the selected milestone's evidence query, waits for a successful load/refetch, and blocks on missing/error data. Missing totals remain unknown instead of displaying an invented zero. Evidence submission awaits query invalidation and returns to page one; successful requests refresh the first history page. Campaign/milestone eligibility, amount validation, idempotency and Backend authorization remain unchanged.

Local evidence before commit: `npm run verify` and production build passed (23 tests, including 7 new executable evidence-state regressions). Targeted Chromium against Docker/Nginx, isolated MySQL 8.4 and Java 21 Backend passed 9/9 scenarios, including a pure CAMPAIGN_CREATOR evidence POST 201 → form → request POST 201/SUBMITTED → history update. Six negative/latency cases were explicitly API-mocked. Additional malformed/null-data guards are included in the same correction. Exact-commit full E2E, final checks and CI results will be posted to PR #7 after commit; these local results alone do not mark FE-06 accepted. Keep PR Draft; no merge or public production deployment.

## 2026-12-19 — UI-03B / U10 — in review

- Integrated the A.3.4 read-only co-signer states into campaign, transparency and admin views with shared RiseIcon artwork.
- Local frontend verify passed including 77 tests (18 new), contract checks against 118 paths, production build and release checks.
- Chromium component smoke with mocked API responses covered the 20 prototype fixtures on three surfaces at 1440 and 375 px. Checked panel overflow and selected status, timer and admin counter assertions. This excludes live backend flows and whole-page visual acceptance.
- Awaiting owner review of React, pull request CI and subsequent merge decision.

## 2026-12-19 — UI-04B / U11 A.1 — React review

- Campaign detail now presents the read-only reconciliation panel below U2. U10 and U11 suppress conflicting receipt evidence.
- Local npm run verify passed including 96 tests (19 new), contract, architecture, production build and release gates.
- Chromium campaign route with intercepted API responses passed 13 scenarios at 1440, 768 and 375 px including retry and contradictory records. No live chain transactions. Owner React review and merge remain pending.

## 2026-12-19 — UI-05B / U12 A.1 — React review

- Replaced section 05 on the transparency page with the approved activity journal. Page-local filters, detail, mismatch notice and unknown records use the existing API. Retained refresh, cursor navigation and guarded explorer access.
- Frontend verification passed locally with 111 tests including 15 new tests. Contract checks covered 118 paths. Production preview with intercepted API responses exercised 13 cases at each of 1440, 768, 375 and 320 px. Checked U9 stale warning, U10 signer role, filtering, pagination, manual refresh, unavailable/error recovery and safe link visibility.
- This fixture coverage excludes live chain transactions. Await owner visual review and CI before merge.

## 2026-12-19 — UI-06B / U13 A.1 — React review

- Transparency section 03 uses the existing anchors response for three selectable histories, prefix coverage, mismatch and incomplete data, and the read-only evidence dialog. Section 04 follows at full width.
- npm run verify passed locally including 128 tests (17 new), contract checks across 118 paths, production build and release gate.
- Chromium production preview with intercepted API data passed 14 cases at 1440, 768, 375 and 320 px (56 total). Included accessible dialog close, safe explorer visibility, retry and U9/U10/U12 smoke. No live chain verification. Staging QA now selects AUDIT before checking its warning.
- Pending owner React visual review and CI. No merge or deployment.

## UI-07B — U14 A.1 status guide · 2026-12-19

- Integrated the approved section 04 guide with RiseIcon, three topics, 15 labeled simulations and local true/false feedback. No API, wallet or transaction changes.
- npm run verify passed locally with 131 tests (3 new), contract checks across 118 paths, production build and release gate.
- Chromium production preview with intercepted API data passed 15 examples at 1440, 768, 375 and 320 px (60 total), including both answers, selection memory and overflow checks. Three additional checks passed with anchor failure, off-chain mode and unavailable configuration.
- Pending React review and overall CI. No merge or deployment.

## UI-08B — U15 A.1 escrow status · 2026-12-19

- Integrated section 01 on /transparency using existing chain configuration, five address types, shared RiseIcon and local-only comparison. Preserved independent co-signer guidance and moved reserves to the next grid row.
- npm run verify passed with 147 tests (16 new), architecture, 118-path OpenAPI check, lint, types, build and release gate. Vite reported the large chunk advisory.
- Chromium production preview with intercepted API responses passed 13 cases at 1440, 768, 375 and 320 px (52 total). Also passed configuration change, failed refetch and retry checks. U13 regression 56/56 and U14 regression 63/63.
- Pending owner React review and overall CI. No merge or deployment.

## UI-09B — U16 A.1 transparency overview · 2026-12-19

- Replaced the introduction on /transparency with a five-section overview, filters, explanatory dialog, quiz and links to the sections. Shared the existing anchor and activity queries with the detail sections, including journal pagination. No new API or backend changes.
- npm run verify passed with 159 tests (12 new), architecture, 118-path contract check, lint, types, production build and release check. Vite still reports a large chunk.
- Chromium production preview using intercepted API responses passed 16 scenarios at 1440, 768, 375 and 320 px (64 total). Checked filter counts, navigation, dialogs, request counts and pagination. U13 passed 56/56, U14 passed 63/63 and U15 passed 52/52 plus 3 refresh checks.
- Pending owner React review and overall CI. No merge or deployment.

## UI-10B — U17 A.1 campaign milestones · 2026-12-19

- Integrated the approved journey in the existing campaign detail column. The public milestone query supplies status, timing, evidence count, conditions and simulated budgets. Comparison reuses the list and omits incomplete column totals. No backend changes.
- npm run verify passed (168 tests including nine new budget cases, 118 contract paths, architecture, lint, types, build and release). Vite retains its chunk-size warning.
- Production preview in Chromium with intercepted API fixtures passed 21 cases at each of 1440, 1024, 768, 375 and 320 px (105/105), including unknown status, sparse amounts, overrun, loading, empty, error/retry, long titles, one and eight milestones. Discovery → detail → simulated contribution passed 20 checks with updated selectors and mocked transparency reads.
- Pending owner review and overall CI. No merge or deployment.

## UI-11B — U18 A.1 campaign funding · 2026-12-19

- Replaced the campaign summary with the approved progress ring, simulated funding and disbursement values, explanation dialog and campaign details. Kept the existing contribution link gated by ACTIVE and explicit backend acceptance. Retained discovery navigation inside the details. No new requests or backend changes.
- npm run verify passed (180 tests including 12 new cases, architecture, 118 contract paths, lint, types, production build and release gate). Vite retains a large chunk warning.
- Chromium production preview with intercepted API data passed 102/102 U18 checks (17 scenarios at 320, 375, 768, 1024, 1200 and 1440 px), including missing data, retry, 404, unknown intake, overfunding and long titles. U17 regression passed 105/105. Discovery through simulated contribution passed 23/23 with fixtures.
- Pending owner React approval and overall CI. No merge or deployment.

## UI-13B · Campaign detail · React integration, 2026-12-20

- UI-13A.2.1 approved. Eight original V2 category backdrops stay fixed under the scrolling content. Updated the milestone toolbar, optional images, request list disclosure and reconciliation caption.
- Explicit public artwork may be bundled at src/assets/milestones/<campaignId>/<milestoneId>.{webp,jpg,jpeg,png}. Missing or failed images use the numbered fallback, or the compact row if no images remain. No automatic mapping from evidence, order, title or gallery.
- Backend dependency. The current MilestoneRequest and MilestoneResponse schemas have no image field. Creator upload and persistence require a separate backend contract. No production image assignments or API changes included.
- Local npm run verify passed with 184 tests and 118 contract paths. Chromium with intercepted API responses passed eight backgrounds at three story lengths, plus full, partial and failed image fixtures. Checked image states and keyboard disclosure at 320, 375, 768, 1024, 1200 and 1440 px. The image fixture build was isolated. Vite still warns about the main bundle size.
- Owner approved UI-13B and compact variant 03. Its darker status panel and cream number badge remain distinct from the content on selection. Both selections passed at all six viewport widths in Chromium.

### UI-14C · Milestone image integration (local review, 2026-12-20)

- Creator can choose or drop one optional image, preview, replace, remove or undo it. Upload runs after validation. Upload and creation retries use independent idempotency keys. Unsaved files stay in memory. Keeping the same route key across viewport changes preserves the editor.
- Campaign detail reads only the linked image through the shared client. A missing or failed image falls back to the sequence number. No usable images selects the compact UI-13B layout.
- Local npm run verify passed with 185 tests and 120 OpenAPI paths. Chromium covered the live creator flow through Nginx, Spring Boot and isolated MySQL, including simulated 503 and lost creation response. Public fixtures covered full, mixed, failed and absent images, six widths and eight fixed V2 backgrounds. No remote CI, deployment, commit or push.

## UI-15C · 2026-12-20 · Local review

Campaign media editor and dynamic readers integrated with UI-15B. Local frontend tests 191/191. Spring Boot and isolated MySQL 8.4 exercised through the TypeScript API client, including 11 uploads, retry, stale version, swap, clear and rejected reads after removal. Chromium desktop/mobile review and remote CI remain pending.

## UI-15D · 2026-12-20 · Awaiting visual approval

Compared UI-15A.1 with Chromium 143 captures at 1440×900 and 375×812. Local create/edit/reopen and touch quick-save passed against Spring Boot and isolated MySQL. Checked eight V2 backgrounds, gallery 6/10, file limits, drag, keyboard ordering and undo. Frontend verify 191/191. Discovery retains its desktop minimum width of 1100 px. Remote CI and physical devices not tested.

## UI-15D.1–E.1 · 2026-12-20 · Approved

Discovery and homepage campaign cards passed local responsive review. The homepage campaign section matched the pre-fix capture at 1440 px exactly. Checked 14 widths from 320 to 1440 px, including touch navigation at 375 px. Chromium 143 desktop and mobile emulation exercised real Spring Boot and isolated MySQL 8.4.13 with V16. Verified 14 WebP images, private drafts, publication, retries, concurrent edits and rollback. Frontend verify passed 191/191. Physical devices were not tested.
