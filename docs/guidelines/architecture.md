# Architecture Guidelines

Layer rules live in [backend.md](./backend.md) section 1. This file holds the two things that span phases: how to move a rule into the domain without breaking open branches, and the record of architecture decisions. Full rationale for each decision is in [docs/TDD.md](../TDD.md) section 7.

## 1. Bridge-then-refactor rule for legacy use-case calls
When an invariant moves into an entity while existing use cases still call an older function (for example a domain policy helper):
1. **Bridge:** keep the old function working with an unchanged signature, so existing callers and tests pass in the same pull request. The new entity method reuses it (`Wallet.debit()` calls `assertSufficientBalance()`, `Wallet.credit()` calls `assertWithinBalanceCapacity()`), so both paths share one rule.
2. **Refactor:** move each caller to the entity method in a separate small commit, or a follow-up phase such as Phase 3A, keeping the HTTP contract, error order, and locking behaviour identical.
3. **Remove:** once no use case calls the old function directly, it stays only as an internal helper of the entity, or is deleted. Record the step in the decision log.
4. A bridge never adds behaviour, and an open bridge always has a follow-up note in docs/PROGRESS.md.

## 2. Decision log
| Date | Decision | Status |
|---|---|---|
| 12 Dec 2026 | Four clean architecture layers with ports injected through NestJS tokens | Accepted |
| 12 Dec 2026 | Money stored as DECIMAL(24,8) and handled in the domain as exact decimal strings and bigint units of 10^-8 | Accepted |
| 13 Dec 2026 | One database transaction per balance change, rows locked with SELECT ... FOR UPDATE in ascending id order | Accepted |
| 14 Dec 2026 | Domain invariants live in entities, value objects, and policies (`Wallet.credit()`, `Wallet.debit()`); use cases only orchestrate | Accepted |
| 14 Dec 2026 | Bridge-then-refactor (section 1) for use cases written before the `Wallet` entity existed | Accepted |
| 14 Dec 2026 | Bridge closed on Phase 3: `TopupUseCase` and `TransferUseCase` call `Wallet.credit()` and `Wallet.debit()`; the amount policy assert helpers are now used only inside `Wallet` | Done |
