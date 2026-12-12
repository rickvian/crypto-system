# Domain layer

Pure business concepts with no framework or database imports.

- `entities/` - plain TypeScript types for users and transactions.
- `repositories/` - repository ports (interfaces) implemented by infrastructure.
- `errors/` - domain errors that presentation maps to HTTP status codes.

Rule: nothing here imports NestJS, Prisma, or Express (docs/STANDARDS.md section 3).
