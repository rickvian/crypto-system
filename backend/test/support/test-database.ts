import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { readSeedOptions, seedAdmin } from '../../prisma/seed';

const BACKEND_ROOT = join(__dirname, '..', '..');
const SAFE_NAME = /^wallet_it_[a-z0-9_]+$/;

function databaseName(): string {
  const name = process.env.TEST_DATABASE_NAME ?? '';
  if (!SAFE_NAME.test(name)) {
    throw new Error(`Refusing to use unexpected test database name "${name}"`);
  }
  return name;
}

async function withAdminClient(run: (admin: PrismaClient) => Promise<unknown>): Promise<void> {
  const admin = new PrismaClient({ datasourceUrl: process.env.TEST_DATABASE_ADMIN_URL });
  try {
    await run(admin);
  } finally {
    await admin.$disconnect();
  }
}

/**
 * Creates the throwaway database, applies the real migrations (0001_init) with prisma migrate deploy,
 * runs the admin seed, and returns a client for arranging and asserting database state.
 */
export async function createTestDatabase(): Promise<PrismaClient> {
  const name = databaseName();
  await withAdminClient((admin) => admin.$executeRawUnsafe(`CREATE DATABASE "${name}"`));
  execFileSync(join(BACKEND_ROOT, 'node_modules', '.bin', 'prisma'), ['migrate', 'deploy'], {
    cwd: BACKEND_ROOT,
    env: process.env,
    stdio: 'pipe',
  });
  const prisma = new PrismaClient();
  await seedAdmin(prisma.user, readSeedOptions(process.env));
  return prisma;
}

/** Disconnects and drops the throwaway database. */
export async function dropTestDatabase(prisma?: PrismaClient): Promise<void> {
  await prisma?.$disconnect();
  const name = databaseName();
  await withAdminClient((admin) =>
    admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`),
  );
}
