# Presentation layer

HTTP boundary.

- `controllers/` - NestJS controllers (thin: validate, call a use case, map the result).
- `dto/` - class-validator request DTOs.
- `guards/` - JwtAuthGuard and RolesGuard.
- `filters/` - exception filters mapping domain errors to HTTP responses.
