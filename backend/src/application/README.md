# Application layer

Use cases that orchestrate domain rules through ports.

- `use-cases/` - one class per operation (register, topup, transfer, reports).
- `ports/` - non-repository ports such as password hashing and token signing.

A use case only orchestrates: it loads data through ports, calls entity methods and domain policies (for example `Wallet.debit()`), persists the result, and sets the transaction boundary. Business invariants such as "balance never below 0" belong to the domain layer.

Rule: depends only on domain; receives ports through dependency injection tokens.
