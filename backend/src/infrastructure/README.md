# Infrastructure layer

Adapters that implement domain and application ports.

- `prisma/` - PrismaService and Prisma-backed repositories.
- `security/` - bcrypt password hasher and JWT signing/verification.

Rule: adapters translate between the database or libraries and domain types; they hold no business rules. The PostgreSQL CHECK constraints are a last line of defense behind the domain entities.
