# Database Review Guidelines

Consult this checklist after every database or Prisma commit before moving on.

## 1. Schema Design
- Verify normalized relational tables, appropriate data types (such as `DECIMAL(24,8)` for money and UUID primary keys), and zero unintended wide tables or JSON/array anti-patterns.

## 2. Migrations
- Confirm migrations apply cleanly from scratch on an empty PostgreSQL database and produce zero drift against `prisma/schema.prisma`.
- Verify migrations are additive, deterministic, and never silently drop or corrupt existing data.

## 3. Constraints and Data Integrity
- Verify database-level `CHECK` constraints (`balance >= 0`, `amount > 0`, non-blank usernames, row-shape invariants), `UNIQUE` constraints, and foreign keys (`ON DELETE RESTRICT` where history must be preserved).

## 4. Indexes and Query Performance
- Confirm indexes exist for foreign keys, uniqueness checks, and hot filter/sort paths (such as `(to_user_id, type, amount DESC)` and `(created_at DESC, id DESC)`).
- Check queries for N+1 patterns, missing pagination, unbounded `SELECT *`, and proper transaction isolation / row locking on balance updates.

## 5. Prisma Models and Seeds
- Verify Prisma models, enums, and `@map` names match the SQL migration exactly.
- Confirm seed scripts are idempotent (safe to re-run without creating duplicates).
