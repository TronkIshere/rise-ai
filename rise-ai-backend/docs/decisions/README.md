# Architecture Decision Records

| ADR | Title | Status |
|---|---|---|
| ADR-001 | Modular monolith on Spring Boot | Accepted; packaging by capability superseded by ADR-008 |
| ADR-002 | MySQL schema, UUID keys, enum roles and append-only ledger | Accepted |
| ADR-003 | Escrow engine abstraction | Accepted |
| ADR-004 | AI monitoring event boundary | Accepted; implemented in Phase 2 (2026-10-25) |
| ADR-006 | Settlement policy and dual-controlled ledger changes | Accepted (Phase 1) |
| ADR-007 | AI monitoring integration mechanics: outbox relay over HTTP, synchronous findings, review in the backend | Accepted (Phase 2) |
| ADR-008 | Layered package structure (controller, service/impl, repository, entity, dto, …) | Accepted (2026-10-25) |
| ADR-010 | Solana escrow | Accepted by the project owner (2027-01-01), devnet and local validators only |

Numbers 005 and 009 are retired and are not reused.

Format: Context, Decision, Alternatives, Rationale, Consequences. Add new ADRs as `ADR-00N-title.md`; never rewrite accepted ones — supersede them.
