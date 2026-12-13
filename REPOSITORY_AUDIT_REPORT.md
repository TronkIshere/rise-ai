# Repository Audit Report

**Dates:** 2026-12-13 to 2026-12-14

**Base commit:** `30ea1b3` on `master`. The working tree was clean when the audit started. Before pushing, the audit commit was rebased onto `origin/master` `afddaec` (14 newer upstream commits: PR #48, #49 and #50) and re-verified there (§13).

**Scope:** Phase 1 (audit and safe cleanup), Phase 2 (deep cleanup and full verification with Docker), Phase 3 (Tailwind-first styling audit and CSS architecture cleanup). Phase 4 (2026-12-14, base `7ba1102`): semantic naming, canonical names for the art-directed pages, a proven Tailwind migration, three bug fixes and the FreelaX reference analysis (§16).

**Result:** 68 files changed, plus this report. Every change was validated; details in §13. No visual change was detected on 19 routes at 1440, 768 and 390 px.

## 1. Executive summary

- **Phase 4 (§16):** removed every chronology name from the frontend: 2,365 occurrences of `b2-`, `u3`…`u6` and `-vNN` class/token names (631 identifiers), 13 components/hooks, 13 stylesheets, public asset folders and one CI-run script now have semantic names. Proven equivalent: the new production CSS is byte-identical to the old CSS run through the same rename, and the unminified JS bundles match with 0 diff lines. `donor-receipts-b2.css` moved into Tailwind utilities, with computed styles identical at 7 widths in headless Chrome. Three reported bugs fixed with tests. Two dead QA scripts deleted. Frontend `npm run verify` PASS, 43/43 tests.
- **Code removed:** 1 unused React component, 2 unused exported functions and a stale API path type, 12 unused SVG symbols, unused Java methods, constants, an endpoint and DTO fields (listed in §5–§6; Java −94 lines net), 2 unreferenced images and 1 workflow that could never run.
- **CSS:** the production stylesheet went from **510.16 kB to 434.44 kB** (gzip 96.44 to 81.52 kB, −15.5%). That came from removing:
  - 493 dead rules or blocks;
  - 647 declarations that a later identical selector always overrides;
  - 81 unused custom properties;
  - 17 `!important` flags.
  Rules: 3,993 → 3,301. Declarations: 14,247 → 11,470.
- **Tailwind migration:** only rules that map exactly onto the theme scale were moved into utilities (4 rules). 71.5% of the remaining declarations would need arbitrary values, because the approved designs are specified in pixels and per-page palettes. Converting them would conflict with the brief ("avoid excessive arbitrary values", "preserve the approved design"), so that CSS stays, organized and justified in §8.
- **Fixed:**
  - The monitoring error-code contract: 9999 is canonical; the unused 9000 was removed.
  - The backend retry set.
  - Several stale docs and env examples.
  - A container-name clash between the two compose stacks.
  - `.gitignore`.
  - A duplicated regex.
  - Five visibility tightenings.
- **Verified with Docker:**
  - Backend: 204 tests, of which 2 are a pre-existing flaky pair that fails intermittently on unmodified HEAD too (§13).
  - Gateway 118/0 failures, monitoring 223/223, simulator 43/43, Foundry 93/93, Fuji read-only 14/14.
  - After rebasing onto `origin/master`: backend 210/210, gateway 125/0 failures, monitoring 223/223, simulator 43/43, frontend 40/40, and 0 visual differences (§13).
  - Docker E2E 61/61, deploy smoke PASS.
  - Frontend `npm run verify` PASS.
  - Visual regression: 0 differences.
- **Real bugs found:** 9, reported in §10 and not fixed, because fixing them changes behavior.

## 2. Architecture and technology stack

| Module | Stack | Role |
|---|---|---|
| `rise-ai-backend/` | Spring Boot 3.3.5, Java 21, JPA, Flyway (V1–V13), MySQL 8.4, Lombok | Business logic, ledger, outbox, REST `/api/v1` (133 operations) |
| `rise-ai-avalanche/` | Spring Boot 3.5, web3j 6.1.0. `contracts/`: Foundry, Solidity 0.8.38, OpenZeppelin 5.7.0 | Chain gateway (signing, nonce, tx tracking, log scanning) and 3 contracts |
| `rise-ai-monitoring/` | Spring Boot 3.5, Java 21, H2, Flyway, optional Ollama. `test-simulator/` is a separate Maven project | Deterministic rules (6 generic, 8 charity) and findings |
| `rise-ai-frontend/` | React 19, Vite 6, TypeScript 5.8, Tailwind CSS 4.1 (`@tailwindcss/vite`), react-router 7, TanStack Query | SPA served by Nginx |
| `contracts/` | JSON Schemas | Event envelope and finding contracts, read by backend and monitoring tests |
| `qa/`, `scripts/`, `.github/workflows/` (8, was 9) | Node/Playwright, Python, bash | Docker E2E, DB checks, backup/restore, CI |

The services share no code and no database.

## 3. Initial health baseline (measured before any change)

| Suite | Command | Result |
|---|---|---|
| Frontend | `npm run verify` | PASS: 37/37 tests, contract 116 paths, CSS bundle 510.16 kB (gzip 96.44 kB) |
| Backend | `mvn -o test` on JDK 21 | Without Docker: 52 pass, 152 Testcontainers errors. **With Docker (Phase 2): 204/204 PASS.** |
| Gateway | `mvn -o test` on JDK 21 | Without Docker: 118 run, 51 skipped. With Docker: 118 run, 0 failures, 3 skipped (intentional) |
| Monitoring | `mvn -o test` on JDK 21 | 223/223 |

Environment notes:
- The default `java` is JDK 25, on which Lombok cannot process the backend's annotations. All Java runs used JDK 21, which the project targets.
- Maven ran offline from the cached 3.9.16 distribution.

## 4. Scope and methods

- **Inventory:** all 1,048 tracked files, plus untracked and ignored ones, including the hidden `.claude/`, `.serena/` and `.github/` folders.
- **Java:**
  - Scans of declarations against references (`name(`, `::name`) across main, test, simulator, resources, yml and SQL; field-level scans of DTOs and entities.
  - Unused imports.
  - Properties records against yml keys.
  - Controller mappings against `openapi-v1.json` (133/133).
  - Framework reachability: stereotypes, `@Bean`, `@Scheduled`, filters, handlers, validators, rule lists, persisted enums.
- **Frontend:**
  - `knip`; `tsc --noUnusedLocals`; prop, branch and type usage.
  - The CSS rule scanner. A rule is dead only if every selector in its list requires a class that no source renders. Classes inside `:not()` never count as required, and `:is()`/`:where()`/`:has()` are dead only if every alternative is. The parser has an assert-based self-check. Classes built at runtime (`u5-` + tone, `b2-login-value-art--` + kind, NavLink states, lucide) are allow-listed.
- **CSS cascade analysis (Phase 3):** postcss-based:
  - Declarations overridden by a later rule with the same selector list in the same file and at-rule chain. Skipped: vendor prefixes, possible browser fallbacks (`dvh`, `clamp()`, `color-mix()`, …), and an earlier `!important` against a later normal declaration.
  - Rules unreachable inside `@scope`.
  - Custom-property liveness by `var()` references.
  - Unused `@keyframes`.
- **Runtime CSS probes (system Chrome via Playwright):**
  - Every `!important` was toggled through CSSOM on all routes at 4 widths.
  - The visual regression harness (§9).
- **Docs and CI:** link checker over 117 `.md` files (373 links); workflow triggers; compose files against `.env.example`.

## 5. Phase 1 findings (all applied)

### SAFE_TO_REMOVE

| # | Location | Component | Evidence |
|---|---|---|---|
| R1 | `rise-ai-frontend/src/pages/CampaignCard.tsx` | Unused component | knip; `git grep -w CampaignCard` finds only the definition and dated design notes |
| R2 | `OnchainViews.tsx` | `DonationReceiptNote` and `.chain-receipt*` CSS | No callers |
| R3 | `public/b2-home/story-human.jpg`, `story-portrait.jpg` | Unreferenced images (187,187 bytes) | 0 references. Identical originals stay in the approved design package. |
| R4–R7 | Monitoring and simulator | `RuleSupport.ENUM_TEXT/enumText()`, `FindingNotePrompt.VERSION`, `CoreContract.SRC_CORRELATION`, `ReportWriter.getDirectory()` | 0 callers |
| R8–R11 | Gateway | `ScanRepository.eventsForEscrow`, `ChainClient.latestBlockTimestamp/receiptLogs`, `AvalancheProperties.signersEnabled()`, test `AnvilRpc.blockTimestamp` | Declarations only |
| R12–R13 | Backend | `OutboxEventRepository.findByEventId`; 2 unused test imports | Declarations only |
| R14 | 6 stylesheets | 112 dead rules | Class names absent from all sources |

### SAFE_TO_FIX

| # | Location | Fix |
|---|---|---|
| F1 | `rise-ai-monitoring/test-simulator/README.md` | Broken anchor fixed |
| F2–F3 | `.gitignore` | Comment corrected; local QA, evidence and backup outputs ignored |
| F4 | `rise-ai-avalanche/contracts/deployments/README.md` | States that `AVALANCHE_FUJI.json` is tracked on purpose |
| F5 | `docs/design/README.md` | Points to the current approved B2 v1.3.2 baseline |
| F6 | `src/api/transparency.ts` | `chainStatusVi` no longer exported |

## 6. Phase 2: resolution of the 16 open findings

| # | Item | Disposition |
|---|---|---|
| U1 | Dead CSS in the design-locked `homepage-b2.css` and `campaign-discovery.css` | **Removed** under the Phase 2 authorization: 226 and 138 dead rules, plus 5 rules that can never match because they are inside `@scope (.campaign-discovery)` but target `html`/`body`. **Verified** by visual comparison (§9). |
| U2 | `src/components/ui/Card.tsx` (unused) | **KEEP.** `AGENTS.md` rule 5 tells contributors to reuse `Button`, `Card`, `Container`. |
| U3 | `.github/workflows/homepage-b2-visual.yml` | **Removed.** It triggers only on push to `feat/homepage-b2-v132-desktop-20261108`, which is merged into `master`, and has no `workflow_dispatch`, so it could never run again. Its scripts `homepage-b2.visual.qa.mjs` and `homepage-b2.live-api-smoke.py` are **kept** as manual design-lock checks, so no visual validation is lost. |
| U4 | Five design-review workflows | **KEEP.** Each has `workflow_dispatch` and is an on-demand evidence tool. `qa/staging-react-real-api-20261110` is not merged, so `staging-react-integration` stays. Note: `campaign-discovery-fullpage-review.yml` still lacks `permissions: contents: read` (security hardening, left for the owner). |
| U5 | `scripts/qa-functional-pages-1440.mjs` | **KEEP.** A manual QA tool; its header documents the `RISE_QA_BASE_URL` it requires. |
| U6 | Backend test dependencies `spring-security-test`, `org.testcontainers:junit-jupiter` | **REVIEW_REQUIRED, retained.** No test source references them and the build compiles without them. The full suite then showed 3 failures, all clock races in `AlertDeliveryIntegrationTest`/`OutboxRelayIntegrationTest`. A/B runs showed the same classes failing on the original pom as well (§13), but a clean 204/204 without them was not achieved, so the removal was rolled back. |
| U7 | Monitoring error code 9000 vs 9999 | **Fixed.** 9999 (`INTERNAL_ERROR`) is canonical: `MONITORING_FAILED(9000)` was never thrown since import `c48edd3`. Removed the constant. Aligned `API_CONTRACT.md`, `EVENT_LIFECYCLE.md`, the monitoring README and `rise-ai-backend/docs/event-contracts.md`. Changed the backend's `MonitoringClient.RETRYABLE_CODES` from 9000 to 9999; the backend retries any 5xx anyway. |
| U8 | Gateway test-only seams (`SubmissionService.speedUp`, `Eip712Digest`, `Signature.toHex`, `ScanRepository.events()`) | **KEEP.** Planned milestone features or test seams. |
| U9 | `RiseAnchor`/`RiseVND` ABIs; the two `deploy-local.sh` scripts | **KEEP.** The ABIs are published artifacts written by `export-artifacts.sh`. The scripts differ: a host CLI, and a compose container with an idempotency check and a chain-31337 guard. |
| U10 | `rise-ai-backend/docker-compose.yml` `container_name: rise-ai-mysql` clashed with the root stack | **Fixed:** renamed to `rise-ai-mysql-dev`. Compose config validates; the named volume is unchanged, so no data moves. |
| U11 | `.env.example` missing optional overrides | **Fixed:** a commented block documents `RISE_FRONTEND_HTTP_PORT`, `RISE_CORS_ALLOWED_ORIGINS` (change both together), `RISE_BACKEND_MONITORING_KEY`, `RISE_MONITORING_PREVIOUS_SERVICE_KEY`, `RISE_AVALANCHE_BENEFICIARY_ADDRESS` and `RISE_AVALANCHE_RELEASE_DELAY`. |
| U12 | `rise-ai-frontend/.env.example` upstream `:18082` was easy to misread | **Fixed:** comment explains it targets a separately run backend; the root stack serves the backend on 8080. |
| U13 | Interface surface | **Fixed:** `CampaignService.isVisible/isOwnerOrAdmin` and `UserService.load` were removed from the interfaces and made `private` in the implementations; `MonitoringClient.toMonitorRequest` is now `private`. `RuleEvaluation.hasFlags` is kept (used by tests). |
| U14 | `.claude/settings.json` | **KEEP unchanged.** Valid and not machine-specific. Declaring a third-party plugin marketplace for everyone is a team trust decision. |
| U15 | Backup scripts cover only `rise_ai` | **Documented** in `docs/ai-monitoring/07-operations-runbook.md`: use `RISE_DB_NAME=avalanche_gateway` for the gateway. The monitoring H2 and Anvil volumes are not covered. |
| U16 | Duplicated identifier regex in monitoring | **Fixed:** `RiseFindingEngine.STORABLE_ID` now compiles `PlatformConstants.IDENTIFIER_REGEX`. |

### Phase 2 deep audit: additional removals

- **Gateway:**
  - The `/addresses/validate` endpoint, `Dtos.AddressValidation` and its import: no consumer, test or doc since `84b36b5`; the gateway is internal (127.0.0.1, API key).
  - `ScanCoordinator.lastResult()`.
  - (A fold of the 3-argument `ChainClient.call` overload was dropped during the rebase: upstream PR #49 now uses it to simulate sender-dependent reverts.)
- **Monitoring:**
  - The `ApplicationException.params` field.
  - The unread `OllamaChatResponse` fields `model`/`done`/`doneReason` and `OllamaModel` fields other than `name` (Jackson ignores unknown properties).
- **Backend test support:** `FindingSchemaContract.validateText` (unused); `SCHEMA_PATH` made private.
- **Frontend:**
  - 12 unused `<symbol>`s in `B2IconSymbols.tsx`.
  - `getAdminEvidence` and two unused `AdminOperation` members (`admin.ts`).
  - A non-OpenAPI path type (`client.ts`).
  - The never-passed `compact` prop of `FundingProgress`.
  - An unused `kind` parameter in `AdminDashboardPage.recordInfo`.

## 7. Deleted files

| File | Size |
|---|---|
| `rise-ai-frontend/src/pages/CampaignCard.tsx` | 31 lines |
| `rise-ai-frontend/public/b2-home/story-human.jpg` | 94,684 bytes |
| `rise-ai-frontend/public/b2-home/story-portrait.jpg` | 92,503 bytes |
| `.github/workflows/homepage-b2-visual.yml` | 116 lines |

No stylesheet was deleted. Removing `donor-receipts-b2.css` was attempted and reverted, because its rules are live below 1200 px (§9).

## 8. Phase 3: styling architecture and Tailwind migration

### Architecture as found

- **Tailwind CSS 4.1** through `@tailwindcss/vite`; no `tailwind.config.js`.
- **Single Tailwind entry:** `src/styles/global.css` imports `tailwindcss`, `tokens.css` (the `@theme` block with the 13 semantic `--color-*` tokens, `--radius-card` and `--font-sans`) and `homepage-b2.css`.
- 16 further stylesheets are imported **unlayered** from `main.tsx`, and 2 are imported by components (`NotFoundPage.css`, `onchain-views.css`).
- **Consequence:** these stylesheets beat Tailwind's `@layer utilities` on any property they both set. So a declaration can only move into a utility if no unlayered rule also targets that element and property.
- **Design lock:** `rise-ai-frontend/AGENTS.md`, `docs/design/UI_GUARDRAILS.md` and `UI_TOKEN_REGISTRY.md` make `tokens.css` the sole runtime token authority and require owner approval for any token value change. Two tests assert stylesheet content: `functional-pages-design.test.mjs` (no hex colors, no restyling of locked pages) and `admin-review-regression.test.mjs`.
- **Usage split:** TSX already uses 1,459 utility class tokens against 1,880 custom class tokens.
  - Application UIs are utility-first: `SiteShell`, creator pages, admin finding and decision forms.
  - The owner-approved, art-directed pages use scoped custom stylesheets: B2 homepage, campaign discovery, campaign detail, transparency v1.1, donor dashboard v2, admin escrow v1.2, rule card v1.2.2.
- There were no inline `style={{}}` attributes and no unused `@keyframes`.

### What was changed

| Change | Count | How it was proven safe |
|---|---|---|
| Dead rules or `@media` blocks removed (all stylesheets, including the locked ones) | 488 + 5 unreachable `@scope` rules | Rule scanner (§4) plus visual comparison |
| Declarations always overridden by a later identical selector in the same file and context | 647 (homepage-b2 401, campaign-discovery 189, b2-sample 24, visual-fixes 14, admin-escrow-v12 9, donor-dashboard-v2 5, transparency-v11 4, alignment 1) | Cascade rule: same specificity, later source order. Assert-based self-check. Visual comparison. |
| Unused custom-property declarations | 81 (tokens.css 27, homepage-b2 31, campaign-discovery 10, functional-pages 7, dashboard-suite 4, campaign-flow 2) | No `var()` reference anywhere, transitively; Tailwind `@theme` utilities checked |
| `!important` flags removed | 17: 14 in the unreachable `html`/`body` rules, plus 3 the CSSOM probe showed have no effect (`.campaign-flow-submit` font-size and font-weight, `.rise-workspace-section-head h2` font-size; no competing state rules) | Runtime probe at 4 widths on all routes, plus visual comparison |
| Token organization | 84 one-property `.b2-homepage { --b2-art-NNN }` rules in `tokens.css` merged into one block | Adjacent rules with the same selector: no cascade change |
| Hex literals replaced by a semantic token | 2 (`#102d25` → `var(--color-brand-ink)` in `campaign-discovery.css`) | Same value; no other `--color-*` literal exists outside `tokens.css` |
| Custom rules migrated to Tailwind utilities | 4: `.lost-actions` → `flex flex-wrap gap-3`, `.campaign-flow-primary` → `min-w-0` (class removed), `.campaigns-content` → `relative`, `.compact-media` → `relative overflow-hidden` | Strict criteria (below), utilities confirmed in the production CSS, visual comparison |

**Migration criteria:**
- The rule is top-level, with a single selector whose subject is exactly `.C`.
- `C` is used once in a static `className` and is referenced by no script or test.
- Any other CSS rule uses `C` only as an ancestor.
- Every declaration maps exactly onto a theme value: the 4 px spacing scale, theme colors, the radius scale. No arbitrary values.
- `C` was rendered on a route the visual harness covers.

Six rules qualified. Two (`.delivery-retry-label`, `.b2-campaign-media`) were **reverted**, because their elements never rendered on a covered route, so equivalence couldn't be shown.

### Custom CSS that remains, and why

Measured on the final tree, only 28.5% of the 11,470 declarations have an exact, non-arbitrary utility. The rest is:
- **Approved per-page palettes:** 2,084 hex literals plus the `--u3-v2-*`, `--u4-v11-*`, `--u5-v12-*`, `--u6-v122-*` and `--b2-art-*` tokens. The tokens are named after their source hex values on purpose, to trace back to the approved packages.
- **Pixel-specified typography and geometry:** 772 `font-size`, 185 `letter-spacing`, 303 `border-radius`, 229 `box-shadow` and 132 `grid-template-columns` declarations.
- **Pseudo-elements:** 123 rules.
- **State rules:** 94.
- **Attribute and structural selectors:** 299.
- **`@scope` blocks.**

Converting these into JSX would turn named, reviewable design specs into long chains of arbitrary values. That would make the locked designs harder to compare with their approved sources, so this CSS is **retained by design**. Other CSS retained for the same reasons:
- **`[hidden] { display:none !important }`**, reduced-motion overrides and `.sr-only`: standard global or accessibility overrides.
- **The remaining 55 `!important` flags:**
  - The runtime probe showed some are needed: the login and workspace headings, and the campaign-detail disclaimer at ≤ 768 px.
  - The rest couldn't be proven unnecessary: an unmatched rule, or one beaten by another `!important`.

### Design tokens

No token value was changed. The 13 semantic `@theme` colors, `--radius-card` and `--font-sans` are untouched. Hex literals equal to a semantic token now use it: only 2 existed. Literals equal to scoped `--b2-art-*` tokens were not rewritten, because those tokens exist only inside `.b2-homepage`.

### Bundle size (production build, `npm run build`)

| | CSS | gzip | JS |
|---|---|---|---|
| Before (`30ea1b3`) | 510.16 kB | 96.44 kB | unchanged |
| After | 434.44 kB | 81.52 kB | unchanged |
| Δ | −75.72 kB (−14.8%) | −14.92 kB (−15.5%) | |
| `origin/master` `afddaec` (after upstream PR #48/#50 added 2 stylesheets) | 524.33 kB | 98.17 kB | |
| This commit rebased onto `afddaec` | 448.57 kB | 83.23 kB | |
| Δ after rebase | −75.76 kB (−14.4%) | −14.94 kB (−15.2%) | |

## 9. Visual verification

**Harness:** compares a build of HEAD (`30ea1b3`) with a build of the working tree.
- Both builds ran against the same Docker backend and data, with a frozen clock, in system Chrome (Playwright, `channel: chrome`).
- **Pages:** 19 routes as guest, donor, creator and admin, at **1440×900, 768×1024 and 390×844** (57 page-views):
  - Guest: home, campaigns, campaign detail, transparency, login, 404.
  - Donor: dashboard, contribute.
  - Creator: dashboard, new campaign, campaign, edit, workspace.
  - Admin: dashboard, escrow, monitoring, delivery, audit, finding detail.
- **For each page view:**
  - The computed style of every element and its `::before`/`::after`, comparing all non-custom properties.
  - Hover and focus states of the first interactive elements.
  - Every `<details>` opened.
  - A full-page screenshot.

**Results:**
- **Final run: 0 computed-style differences and 0 state differences on all 57 page-views.**
- Five screenshots differed by a few pixels. Each is within that page's own variance between two captures of the same base build, or was shown identical by 4+4 repeat captures (`/campaigns` at 390 px).
- `/admin/audit` at 390 px changes page height between two captures of the base build itself, so its screenshot is not deterministic. Its computed styles are identical.

**Regressions found by the harness and fixed during the work:**
- The first CSS pruner treated `.b2-login-story > p:not(.rise-entry-seal)` as dead because of the class inside `:not()`, so the login copy lost its color. The pruner was rewritten with a real selector parser and the CSS regenerated from HEAD.
- The `donor-receipts-b2.css` consolidation broke `/donor` at 768 and 390 px: the approved override sits in `@media (min-width:1200px)`. It was reverted.

**Not run:**
- **BLOCKED:** the design QA scripts (`scripts/qa-*.mjs`, `homepage-b2.visual.qa.mjs`). They need Playwright's bundled Chromium, whose download stalled, and a later install was stopped by the system for low memory. The harness above replaced them.
- **NOT VERIFIED:** a scan for utilities that unlayered CSS overrides on the 298 elements that mix both. The tool was written; its run was cancelled.

## 10. Real bugs found (reported, not fixed)

| Area | Bug |
|---|---|
| Gateway | The log scanner never runs with default settings (`interval-ms` defaults to 0) |
| Gateway | `ProviderProfile.minGapMs` is read but never applied |
| Monitoring simulator | The generic suite ignores the configured service key |
| Frontend | `AdminReviewPage` evidence review calls its success handler twice. **Fixed in Phase 4** (§16) |
| Frontend | Donor labels can render `undefined`. **Fixed in Phase 4** (§16) |
| Frontend | The countdown can show "60 phút" instead of rolling over. **Fixed in Phase 4** (§16) |
| Frontend | The global font `'Be Vietnam Pro'` is never loaded (only the approved-pages alias is) |
| Backend | `EscrowSummary.SIMULATION_DISCLAIMER` wording may be inaccurate when the avalanche engine is active |
| Backend tests | `AlertDeliveryIntegrationTest` and `OutboxRelayIntegrationTest` are flaky. They set `next_attempt_at = utc_timestamp(6)` from MySQL, then claim rows against the JVM clock, and the Docker VM clock runs about 150 ms ahead of the host. Reproduced on unmodified HEAD. |

## 11. Dependencies

None removed and none added. The two backend test dependencies stay (U6). Playwright was used from a one-off install in `node_modules` with `--no-save`; no manifest or lockfile changed.

## 12. Before and after metrics (tracked files)

| Metric | Before | After | Δ |
|---|---|---|---|
| Tracked files | 1,048 | 1,044 (+1 with this report) | −4 |
| Tracked bytes (working tree, before this report) | 14,777,721 | 14,496,612 | −281,109 |
| Java lines (576 files) | 41,433 | 41,339 | −94 |
| TSX files / lines | 54 / 4,698 | 53 / 4,660 | −1 / −38 |
| CSS files / lines | 29 / 11,304 | 29 / 10,309 | 0 / −995 |
| CSS rules / declarations | 3,993 / 14,247 | 3,301 / 11,470 | −692 / −2,777 |
| `!important` | 72 | 55 | −17 |
| Overridden (dead) declarations | 647 | 0 | −647 |
| Production CSS | 510.16 kB (gzip 96.44) | 434.44 kB (gzip 81.52) | −14.8% (gzip −15.5%) |
| Workflows | 9 | 8 | −1 |

## 13. Validation results (final tree unless noted)

| Check | Result |
|---|---|
| Frontend `npm run verify` (architecture, contract 116 paths, eslint 0 warnings, typecheck, 37/37 tests, build, release check) | **PASS** |
| Visual regression, 57 page-views (§9) | **PASS**: 0 style and 0 state differences |
| Monitoring core `mvn -o test` | **PASS** 223/223 |
| Monitoring simulator `mvn -o test` | **PASS** 43/43 |
| Gateway `mvn -o test` (Testcontainers Anvil) | **PASS**: 118 run, 0 failures, 3 skipped (intentionally skipped tests, also skipped on HEAD) |
| Backend `mvn -o test` (Testcontainers MySQL) | **202/204; 2 FAIL, pre-existing flake.** The 2 failures are `AlertDeliveryIntegrationTest` clock races (§10). The same class failed 1 of 2 runs on a clean worktree of unmodified HEAD and 1 of 2 runs on the audited tree. Before the changes, a full run was 204/204. |
| Foundry `forge test` | **PASS**: 93 tests, 14 suites (no Solidity changed) |
| Fuji verification `verify-fuji.sh` (read-only public RPC, no transactions) | **PASS** 14/14 |
| Compose `config` | **PASS** for the root stack and the backend dev stack. Frontend compose passes with `RISE_FRONTEND_BACKEND_UPSTREAM` set. |
| Full stack `docker compose up` (simulated escrow engine, isolated project `rise-ai-audit`) | **PASS**: all services healthy; the one-shot init containers exited 0 |
| Docker E2E `qa/docker-e2e/e2e.mjs` | **PASS** 61/61; 74 API calls, 0 5xx. One console error: the expected 401 from the failed-login test. Ran against the Phase 2 tree. |
| `supplement.mjs`, `db-verify.py` (read-only) | **PASS** (all printed checks; ran against the Phase 2 tree) |
| Deploy smoke `npm run deploy:smoke` (Docker target) | **PASS** |
| Markdown links | **PASS**: 373 links in 117 files |
| `git diff --check` | **PASS** |
| Design QA scripts `scripts/qa-*.mjs` | **BLOCKED**: bundled Chromium unavailable (§9) |
| Utilities overridden by unlayered CSS | **NOT VERIFIED** (§9) |

### Re-verification after rebasing onto `origin/master` `afddaec`

| Check | Result |
|---|---|
| Rebase conflict | `ChainClient.java`: upstream PR #49 extended the 3-argument `call` overload, so upstream's version was kept. An auto-merged line that would have dropped the `from` address was corrected, so the audit's diff of that file is now only the two dead methods. |
| Removed symbols vs. upstream code | No new usage of any removed Java/TS symbol (counts compared at `30ea1b3` and `afddaec`) |
| Removed CSS vs. upstream code | No class from the base stylesheets is newly used by upstream TSX. No `var()` in the new stylesheets references a removed custom property. The new stylesheets touch none of the de-`!important`-ed or migrated selectors. |
| Frontend `npm run verify` | **PASS**: 40/40 tests (3 new upstream tests), architecture, contract, lint, typecheck, build, release |
| Visual regression, `afddaec` build vs rebased build, 57 page-views | **PASS**: 0 style and 0 state differences; 3 screenshot diffs of 4–9 px, below each page's own re-shot noise |
| Backend `mvn -o test` | **PASS** 210/210 |
| Gateway `mvn -o test` | **PASS**: 125 run, 0 failures, 3 skipped |
| Monitoring core / simulator | **PASS** 223/223 and 43/43 |

During this run Docker Desktop stopped once under host memory pressure. It was restarted, and every affected suite was rerun to completion; the results above are from the complete runs.

No public network deployment, production database or real funds were touched. Existing Docker volumes (`rise-ai-e2e_*` and others) were not modified. The audit stack ran under its own project name.

## 14. Remaining risks and limitations

- **Visual coverage** is limited to the 19 routes and the states the harness visits. Rare states could still hide a difference: dispute threads, error, empty and loading screens, and admin review of a specific evidence item. These were not compared, and there the evidence is static analysis only. CSS removed by the dead-rule scan targets classes that no source renders, so those removals cannot affect those states either; the cascade-based removals (overridden declarations) are state-independent by construction.
- **Java:** analysis was by name. DTO fields read by Jackson from external payloads were removed only where the receiving class ignores unknown properties.
- **Backend flaky tests** (§10) can make CI red intermittently, independent of this change.
- Monitoring's deterministic error code is now 9999 only. An external client matching on 9000 would never have received it, because it was never emitted.

## 15. Commit

Phases 1 to 3 are committed as **one commit** (`7ba1102`) on `master` and pushed to `origin/master`, as the owner requested. Phase 4 is a second single commit on `master`, pushed on the owner's instruction of 2026-12-14 (§16.12).

## 16. Phase 4: semantic naming, Tailwind migration, bug fixes and FreelaX reference (2026-12-14)

### 16.1 Target, reference and starting state

- **Target:** `D:\MiniProject\rise-ai`, branch `master`, clean working tree at `7ba1102`, equal to `origin/master`. Instructions read: root `README.md`, `rise-ai-frontend/AGENTS.md` (FE-00 to FE-06 rules, design baseline lock), `rise-ai-frontend/docs/ARCHITECTURE.md` and `DESIGN_SYSTEM.md`, `docs/design/README.md`, and §1 to §15 of this report. `.env` was not read.
- **Reference:** `D:\MiniProject\FreelaX\frontend` (FreelaX repository at `ff987e6`), read-only.
- **Incident, corrected:** the session started with FreelaX as the working directory, which was first taken for the target. Before the owner pointed out the real target, FreelaX received edits: 13 `export` keywords removed in `frontend/src`, and stray `.js` files from a `tsc` probe. A background Java baseline build was also started there. All of it was undone: the edits reverted with `git checkout` of exactly those 13 files, the `.js` files deleted, and the build container stopped. FreelaX now shows 0 tracked changes, and its untracked list is the same as at session start. Not undone: ignored, reproducible build outputs that existed before were regenerated (`frontend/dist`, `frontend/tsconfig.tsbuildinfo`, `payment-backend/target`, `marketplace-backend/target`).

### 16.2 Versions (installed, read from `node_modules`)

React 19.3.1, react-router 7.18.7, TanStack Query 5.108.7, Vite 6.4.6, TypeScript 5.8.3, Tailwind CSS 4.3.5 with `@tailwindcss/vite` 4.3.5 (the manifest asks for `^4.1.0`), ESLint 9.39.5, lucide-react 0.511.0. Node 26.13.1 on this machine; `engines` requires 22.12 or later. Backend versions are unchanged from §2.

**Documentation:** no web documentation was fetched in this phase. The Tailwind features used were checked against the output of the installed 4.3.5 compiler, in the production CSS:
- `grid-cols-[…]`, the `text-(--var)` CSS-variable shorthand, and the arbitrary at-rule variant `[@media(max-width:620px)]:`.
- The built-in `max-[620px]:` was rejected: it compiles to `width < 620px`, but the original rule is `max-width: 620px` (≤ 620).

### 16.3 FreelaX reference analysis

FreelaX frontend: React 18.3.1, react-router-dom 6.30.3, Vite 6.3.5, TypeScript 5.8.3, Vitest 3.2.4 (33 files, 903 tests, all passing on this machine). The structure is a flat `src/` of feature files named after what they do (`Finance.tsx`, `ContractDispute.tsx`), a small UI kit in `src/ui/kinetic`, and one plain-CSS stylesheet (`styles.css`, 1,985 lines) with CSS-variable tokens. No Tailwind.

| Convention | Decision | Why |
|---|---|---|
| Files, components and classes named for their responsibility; no version or design-round names in source | **Adopted** | That is the main change of this phase (§16.4) |
| Stable semantic class names kept as hooks for tests and QA selectors, styling separate | **Adopted** | `donor-receipt` stays as a hook while its styling moved to utilities (§16.6) |
| Small shared primitives instead of repeated markup | **Adopted** where it removes repetition: `navLinkClass` in `SiteShell` replaces 7 copies of the same class builder | |
| One global plain-CSS stylesheet and CSS-variable tokens | **Rejected** | The target uses Tailwind 4 with `@theme` tokens, and the brief requires Tailwind |
| Flat `src/` layout | **Rejected** | `AGENTS.md` rule 3 requires the layered `src/app`, `api`, `auth`, `pages`, `components`, `lib`, `styles` layout |
| Vitest and Testing Library | **Rejected** | The target tests with `node:test` without a DOM library; adding a framework is not justified by this work |
| FreelaX payment, escrow, tax, marketplace or blockchain logic | **Not copied** | Unrelated business domain |

### 16.4 Semantic naming

- **Components and hooks** (`src/components/ui`, `src/pages`, `src/lib`):
  - `B2Hero`, `B2Story`, `B2Categories`, `B2Milestones`, `B2Transparency`, `B2Campaigns`, `B2CampaignCards` → `HomeHero`, `HomeStory`, `HomeCategories`, `HomeMilestones`, `HomeTransparency`, `HomeCampaigns`, `HomeCampaignCards`.
  - `B2TopNavigation` → `TopNavigation`, `B2Footer` → `SiteFooter`, `B2SectionLink` (and `B2SectionLinkProps`) → `SectionLink`, `B2IconSymbols` → `SiteIconSprite`.
  - `useB2Desktop` → `useDesktopViewport`, with `conceptViewport`/`isSampleViewport` → `desktopViewportQuery`/`isDesktopViewport`.
  - Route handle keys `b2Sample`/`b2Footer` → `desktopShell`/`paperFooter`.
  - `donor-hero-v2.svg` → `donor-hero.svg`.
- **Stylesheets:** 13 renamed, listed with their roles in `rise-ai-frontend/docs/DESIGN_SYSTEM.md` "Stylesheets and naming" (for example `homepage-b2.css` → `homepage.css`, `admin-escrow-approved-v12.css` → `admin-escrow.css`, `owner-dashboards-1440.css` → `dashboards-desktop.css`). The import order in `main.tsx` is unchanged, so the cascade is unchanged.
- **Classes and custom properties:** 631 identifiers, 2,365 occurrences in `src` and `scripts`; 0 remain. Mapping:
  - `b2-` → `paper-` (the "Paper Landscape" design system), with `b2-sample-` → `desktop-shell-`.
  - `u3-`/`u3-v2-` → `donor-art-`, `u4-`/`u4-v11-` → `transparency-art-`, `u5-`/`u5-v12-` → `escrow-art-`.
  - `u6-` → `rule-card-`, `u6-v122-` → `rule-card-art-`.
  - Page scopes `u3-approved-v2`, `u4-approved-v11`, `u5-approved-v12` → `donor-art-scope`, `transparency-art-scope`, `escrow-art-scope`.
  - `u5-mint`/`u5-apricot` → `escrow-art-panel-mint`/`escrow-art-panel-apricot`, so that the map stays one-to-one with the `--escrow-art-mint` token.
  - `donor-receipt-b2` → `donor-receipt`.
- **Map safety:** the rename tool refused to run unless the map was one-to-one and no new name already existed anywhere in the frontend, `qa/` or the workflows. A first run found the 2 collisions above, which were resolved before applying.
- **Public assets:** `/b2-home/` → `/home-art/`, `/approved-ui/u4-hero.svg` and `u5-hero.svg` → `/page-art/transparency-hero.svg` and `escrow-hero.svg`.
- **Scripts:** `pr42-onchain-visual.qa.mjs` → `campaign-detail-onchain-visual.qa.mjs`, with `staging-react-integration.yml` updated.
- **Inert markers removed:** class `dossier-v11` (no selector anywhere), and attributes `data-design="T1.2-approved"`, `"K1+Journey-approved"`, `"campaign-discovery-b2-desktop-1440"` and `data-concept="c"` (read by no CSS, test, script or document).

**Legitimate versions kept:**
- `/api/v1` and `openapi-v1.json`, `*.v1.schema.json` event contracts, Flyway `V1`–`V13`.
- Approved-package identifiers in CSS comments, such as `rise-u4-v11-review` with its SHA-256.
- The path `docs/design/art-direction/approved/b2-development-master-v1.3.2/`.
- QA screenshot output names that review documents cite, such as `pr42-u3-real-donor-receipt-1440`, `before-v13-1440` and `visual-qa/b2-v132`.

Historical records in `docs/design/` keep their text; the old → new table in `DESIGN_SYSTEM.md` keeps them traceable.

**Backend modules:** a name scan of `rise-ai-backend`, `rise-ai-avalanche`, `rise-ai-monitoring`, `qa`, `scripts` and `contracts` found no chronology names in class, file or identifier names. The only matches were legitimate: schema `v1`, `openapi-v1`, `backup-mysql.sh` and JUnit `@TempDir tempDir`. No backend file changed in this phase.

### 16.5 Proof that the renames changed nothing rendered

1. The production CSS after the change is **byte-identical** to the old production CSS passed through the same rename function.
2. The old tree (`git archive HEAD`) and the new tree were built with `--minify false`. After the rename function was applied to the old JS bundle, `diff` reported **0 lines**. The minified bundles differ only in esbuild's local identifier letters: same length, 866,439 bytes.
3. The set of static assets in `dist/` is the same after mapping the renamed folders.

### 16.6 Tailwind migration

- **Migrated:** `donor-receipts-b2.css`, a rule plus a media query on the receipt card, is deleted. Its declarations are now utilities on `DonorReceiptCard`: `grid min-w-0 grid-cols-[108px_minmax(0,1fr)] text-(--donor-art-color-673410) [@media(max-width:620px)]:grid-cols-[74px_minmax(0,1fr)]`. The literal `#673410` became the existing token `--donor-art-color-673410`, which is defined on `.donor-art-scope`, the static class of the only ancestor that renders the card.
- **Proof:** the old CSS with old markup and the new CSS with new markup were loaded in headless system Chrome. `getComputedStyle` of all 15 elements of the card, all non-custom properties, was compared at 390, 620, 621, 900, 1199, 1200 and 1440 px: **identical at every width**. Probes confirmed the 74 px / 108 px column switch and the ≥ 1200 px `display:block` override from `donor-dashboard.css` still apply.
- **Not migrated, with reasons:**
  - `onchain-views.css`: its `.chain-*` rules are overridden by the unlayered `transparency.css` and `campaign-detail-timeline.css`. Utilities live in `@layer utilities` and would lose to, or flip, that cascade.
  - `functional-pages-desktop.css`: it consists of `:root :is(…)` multi-page selectors.
  - The art-directed sheets: same reasons as §8.
- **Gate 8 is therefore PARTIAL:** 21 authored stylesheets remain, down from 22, with 9,547 lines, down from 9,558. The owner chose this scope in-session ("Foundation + partial").

### 16.7 Bugs fixed (from §10)

| Bug | Fix | Test |
|---|---|---|
| Evidence review refetched twice | Removed the inner `onSuccess` in `AdminEvidenceRow`; `AdminDecisionForm.onComplete` already calls `onChanged` | Covered by reading; no DOM test harness exists |
| Countdown could read "60 phút" | `remaining()` rounds the total minutes once, then splits days, hours and minutes | `scripts/release-countdown.test.mjs` (3,599 s → "1 giờ 0 phút", 86,399 s, 61 s, 90,061 s, edge cases) |
| Donor labels could render `undefined` | `donationLabel`, `refundLabel` and `disputeLabel` fall back to `'Trạng thái: ' + value`, as `campaign-display.ts` already does; the now-redundant `?? 'Chưa xác định'` in `DonorReceiptCard` was removed | `scripts/donor-display.test.mjs` |

**Still open, not fixed (behaviour or design-lock changes):**
- The `'Be Vietnam Pro'` global font is never loaded; loading it would change the locked look.
- The gateway scanner default interval (`0`) and `ProviderProfile.minGapMs`.
- The simulator service key.
- The `SIMULATION_DISCLAIMER` wording.
- The flaky backend clock tests.

### 16.8 Removed

- `scripts/homepage-b2.visual.qa.mjs` and `scripts/homepage-b2.live-api-smoke.py`: one-off QA tools for the finished homepage integration, referenced by no workflow, `package.json` or document.
- `src/styles/donor-receipts-b2.css`, after migration.
- The class `dossier-v11`, 4 inert `data-*` attributes and the redundant `??` fallback.
- 7 duplicated nav-link class builders, merged into one.

### 16.9 Validation (Phase 4 tree)

| Check | Result |
|---|---|
| Frontend `npm run verify`: architecture, contract 116 paths, ESLint 0 warnings, typecheck, tests, build, release check | **PASS**. Tests 43/43; before 40/40, plus 3 new |
| Rename equivalence (§16.5) | **PASS**: CSS byte-identical, unminified JS 0 diff lines |
| Tailwind computed-style check (§16.6) | **PASS**: identical at 7 widths |
| `node --check` on every changed QA script | **PASS** |
| QA scripts with Playwright (`qa-*.mjs`, `staging-react-real-api.qa.mjs`, `campaign-detail-onchain-visual.qa.mjs`) and Docker E2E | **NOT RUN**: they need the Docker stack and a Playwright browser, which are not installed here (as in §9) |
| Full-app screenshot comparison | **NOT RUN**. For the renames, the bundle identity in §16.5 is a stronger guarantee. For the 4 removed attributes and the removed class, no selector references them. |
| Backend, gateway, monitoring, simulator, Foundry, Fuji read-only | **NOT RE-RUN**: no file in these modules changed since `7ba1102`, whose results are in §13 |

### 16.10 Before and after (tracked files)

| Metric | `7ba1102` | Phase 4 |
|---|---|---|
| Tracked files | 1,058 | 1,057 |
| Authored stylesheets / lines | 22 / 9,558 | 21 / 9,547 |
| TSX files | 53 | 53 |
| Versioned class/token occurrences in `src` + `scripts` | 2,365 | 0 |
| Production CSS (gzip) | 448.57 kB (83.23 kB) | 462.36 kB (83.70 kB) |
| Production JS (gzip) | 863.45 kB (274.27 kB) | 865.77 kB (274.35 kB) |
| Frontend tests | 40 | 43 |

The CSS grows 13.8 kB raw (+0.47 kB gzip) because the semantic names are longer than `b2-`/`u5-v12-`. This is accepted: names are not a performance lever, and the gzip difference is 0.6%.

### 16.11 Acceptance gates (this phase)

| Gate | Status |
|---|---|
| 1 Repository and documentation coverage | **PASS** for the frontend. Backend coverage is the §4–§6 audit of `7ba1102`, not repeated |
| 2 Framework-native optimization | **PASS** within scope: no handwritten functionality was found that the installed libraries replace; `useDesktopViewport` already uses `useSyncExternalStore` |
| 3 Physical dead code elimination | **PASS**: deletions in §16.8 and §5–§7 |
| 4 Canonical implementation consistency | **PASS**: one implementation per responsibility; no versioned pairs remain |
| 5 Semantic naming | **PASS** (§16.4); legitimate versions kept |
| 6 Dependency and infrastructure hygiene | **PASS**: no dependency added or removed; workflow path updated; no broken references (`verify`, `node --check`) |
| 7 FreelaX reference alignment | **PASS** (§16.3); the reference is back to its starting state (§16.1) |
| 8 Tailwind-only compliance | **PARTIAL** (§16.6; scope chosen by the owner) |
| 9 Functional and visual verification | **PARTIAL**: equivalence proven by bundle identity and computed styles; full-app browser and QA runs NOT RUN |
| 10 Full-system regression verification | **PARTIAL**: frontend PASS; backend suites not re-run because they are unchanged |
| 11 Minimal complexity | **PASS**: no new dependency, abstraction or folder; one in-file helper |
| 12 Final repository integrity | **PASS**: diff reviewed, no temporary files in the repository, documentation updated |

### 16.12 Commit

One commit on `master`, pushed to `origin/master` on the owner's explicit instruction in session ("commit lại trong 1 commit sau đó push lên master"). This overrides `AGENTS.md` rule 9 ("No direct push or merge to `master`") for this change only.
