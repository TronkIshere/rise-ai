# Rise AI UI design contract

Rise AI is a *public charity platform*, not a SaaS application. Public pages are open and readable; future creator/admin workflows may use a denser utility layout but must share the same tokens.

- Typography: Be Vietnam Pro preferred, Segoe UI/system fallback. Respect Vietnamese diacritics.
- Palette and radius are defined once in `src/styles/tokens.css` (forest green, warm near-white, readable dark ink, accessible error).
- Reuse `Button`, `Card`, `Container`; keep buttons/inputs 44px minimum hit targets.
- Use semantic HTML, focus outlines, form labels, `aria-live` for errors, and responsive layouts starting at 320px.
- No MUI, hotel black/gold aesthetic, arbitrary hex colors in pages, invented charts or financial balances.
- All monetary values indicate **simulation**. AI is an advisor; never label its findings as final fraud proof.
- Add a new token/component only when needed by two screens or a documented pattern.

## Stylesheets and naming (2026-12-14)

New UI uses Tailwind utilities with the `@theme` tokens of `src/styles/tokens.css`. The approved, art-directed pages keep
scoped stylesheets: most of their declarations have no exact utility, and named CSS is easier to compare with the
approved sources. Files and class prefixes are named after what they style,
not after the design round that produced them:

| Stylesheet (`src/styles/`) | Styles | Class / token prefix |
|---|---|---|
| `homepage.css` | Homepage and the shared "Paper Landscape" header/footer chrome | `paper-`, `--paper-art-*` |
| `desktop-shell.css` | Desktop (≥1200px) shell of routes whose handle sets `desktopShell` | `desktop-shell-` |
| `campaign-detail.css`, `campaign-detail-timeline.css`, `campaign-detail-panels.css` | `/campaigns/:slug`: page layout; milestone timeline and on-chain block; funding panel, controls and notices | |
| `functional-pages.css`, `functional-pages-desktop.css` | Account, dispute, creator and admin detail pages (`.rise-deep-page`); their desktop completion | |
| `transparency.css` | `/transparency` desktop artwork | `transparency-art-` |
| `admin-escrow.css` | `/admin/escrow` desktop artwork | `escrow-art-` |
| `donor-dashboard.css` | `/donor` desktop artwork | `donor-art-` |
| `admin-rule-card.css` | Monitoring rule cards | `rule-card-`, `--rule-card-art-*` |
| `dashboards-desktop.css` | Desktop polish of the admin queue and donor dashboard | |
| `be-vietnam-pro.css` | Self-hosted Be Vietnam Pro faces for the approved pages | |

Earlier names, for reading historical records in `docs/design/`: `homepage-b2.css` → `homepage.css`, `b2-sample.css` →
`desktop-shell.css`, `campaign-detail-alignment-b2.css` → `campaign-detail.css`, `campaign-detail-u2-b2.css` →
`campaign-detail-timeline.css`, `campaign-detail-u2-visual-fixes.css` → `campaign-detail-panels.css`, `functional-pages-b2.css`
→ `functional-pages.css`, `final-functional-completion.css` → `functional-pages-desktop.css`, `transparency-approved-v11.css`
→ `transparency.css`, `admin-escrow-approved-v12.css` → `admin-escrow.css`, `donor-dashboard-approved-v2.css` →
`donor-dashboard.css`, `admin-rule-card-approved-v122.css` → `admin-rule-card.css`, `owner-dashboards-1440.css` →
`dashboards-desktop.css`, `approved-be-vietnam-pro.css` → `be-vietnam-pro.css`; `donor-receipts-b2.css` was migrated to
utilities in `DonorReceiptCard.tsx`. Class prefixes: `b2-` → `paper-` (`b2-sample-` → `desktop-shell-`), `u3-`/`u3-v2-` →
`donor-art-`, `u4-`/`u4-v11-` → `transparency-art-`, `u5-`/`u5-v12-` → `escrow-art-`, `u6-` → `rule-card-`, `u6-v122-` →
`rule-card-art-`; the page scopes `u3-approved-v2`, `u4-approved-v11`, `u5-approved-v12` are now `donor-art-scope`,
`transparency-art-scope`, `escrow-art-scope`. Components: `B2Hero`, `B2Story`, `B2Categories`, `B2Milestones`,
`B2Transparency`, `B2Campaigns`, `B2CampaignCards` → `Home*`; `B2TopNavigation` → `TopNavigation`; `B2Footer` → `SiteFooter`;
`B2SectionLink` → `SectionLink`; `B2IconSymbols` → `SiteIconSprite`; `useB2Desktop` → `useDesktopViewport`. Public assets:
`/b2-home/` → `/home-art/`, `/approved-ui/u4-hero.svg` and `u5-hero.svg` → `/page-art/transparency-hero.svg` and
`escrow-hero.svg`.
