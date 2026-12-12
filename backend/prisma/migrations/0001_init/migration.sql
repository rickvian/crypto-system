-- Initial schema for the Insignia crypto wallet (docs/TDD.md 7.1).
-- Generated from prisma/schema.prisma with "prisma migrate diff", then extended by hand with
-- CHECK constraints, which the Prisma schema language cannot express.

-- Enums
CREATE TYPE "user_role" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "transaction_type" AS ENUM ('TOPUP', 'TRANSFER');

-- Users: one wallet per user, so the balance lives on the user row.
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "username" VARCHAR(64) NOT NULL,
    "password_hash" VARCHAR(72),
    "role" "user_role" NOT NULL DEFAULT 'USER',
    "balance" DECIMAL(24,8) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
    -- Last line of defense for FR-5: a wallet balance is always >= 0.
    CONSTRAINT "users_balance_non_negative_check" CHECK ("balance" >= 0),
    -- Usernames are required and never blank.
    CONSTRAINT "users_username_not_blank_check" CHECK (length(btrim("username")) > 0)
);

-- Transactions: the ledger of every topup and transfer.
CREATE TABLE "transactions" (
    "id" UUID NOT NULL,
    "type" "transaction_type" NOT NULL,
    "amount" DECIMAL(24,8) NOT NULL,
    "from_user_id" UUID,
    "to_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transactions_amount_positive_check" CHECK ("amount" > 0),
    -- Row shape: a TOPUP has no sender; a TRANSFER has a sender different from the recipient.
    CONSTRAINT "transactions_row_shape_check" CHECK (
        ("type" = 'TOPUP' AND "from_user_id" IS NULL)
        OR ("type" = 'TRANSFER' AND "from_user_id" IS NOT NULL AND "from_user_id" <> "to_user_id")
    )
);

-- users(username): username lookup and duplicate check (409 on POST /user).
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- Top transactions per user (debit side) and the top users aggregation.
CREATE INDEX "transactions_from_user_id_amount_idx" ON "transactions"("from_user_id", "amount" DESC);

-- Top transactions per user (credit side, TRANSFER rows only).
CREATE INDEX "transactions_to_user_id_type_amount_idx" ON "transactions"("to_user_id", "type", "amount" DESC);

-- Admin transaction list: stable pagination and date filters.
CREATE INDEX "transactions_created_at_id_idx" ON "transactions"("created_at" DESC, "id" DESC);

-- Foreign keys: ledger rows keep their users (no cascading deletes).
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_to_user_id_fkey" FOREIGN KEY ("to_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
