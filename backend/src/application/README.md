# Application layer

Use cases that orchestrate domain rules through ports.

- `use-cases/` - one class per operation (register, topup, transfer, reports).
- `ports/` - non-repository ports such as password hashing and token signing.

Rule: depends only on domain; receives ports through dependency injection tokens.
