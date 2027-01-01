# UI design records

Read these before any frontend redesign:

1. [UI guardrails](UI_GUARDRAILS.md): scope, data and change-control rules.
2. [UI token registry](UI_TOKEN_REGISTRY.md): runtime tokens and their approval state. The runtime source is `rise-ai-frontend/src/styles/tokens.css`.
3. [Design decision log](DESIGN_DECISION_LOG.md): what the owner approved, and when.

## Approved sources

| Page or part | Source |
|---|---|
| Homepage | [B2 Development Master v1.3.2](art-direction/approved/b2-development-master-v1.3.2/INTEGRATION_STATUS.md), [changelog](art-direction/approved/b2-development-master-v1.3.2/CHANGELOG_V1_3_2.md), [React mapping](art-direction/approved/b2-development-master-v1.3.2/REACT_IMPLEMENTATION.md) |
| Homepage categories | [Categories C3.1](art-direction/approved/categories-c3.1/DESIGN_DECISION.md) |
| Campaign discovery, dashboards, functional pages | [Review package 2026-11-12](art-direction/reviews/campaign-discovery-1440-20261112/CHECKPOINT.md), also used by the two design-review workflows in `.github/workflows/` |

The wireframes v0.2 to v0.7 and the style studies v0.8 were replaced by the sources above and removed on 2027-01-02. They stay in the git history (`git log --diff-filter=D -- docs/design`).
