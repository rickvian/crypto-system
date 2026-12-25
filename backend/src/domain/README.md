# Domain layer

Pure business concepts and the business rules (invariants) that protect them. No framework or database imports.

- `entities/` - `Wallet` is an entity class with behaviour: `credit()` and `debit()` enforce "balance never below 0" and the DECIMAL(24,8) capacity limit. `User` is a plain data type, and `TransactionType` lists the ledger row types.
- `value-objects/` - exact money helpers (`money.ts`) that compare and add amounts as bigint units of 10^-8.
- `policies/` - stateless rules shared by entities and use cases, such as amount validation and date range parsing.
- `repositories/` - repository ports (interfaces) implemented by infrastructure.
- `errors/` - domain errors that presentation maps to HTTP status codes.

Rules:
- Domain invariants live here, in entities, value objects, and policies. Use cases call them; they never re-implement them.
- Nothing here imports NestJS, Prisma, or Express (docs/guidelines/backend.md section 1).
