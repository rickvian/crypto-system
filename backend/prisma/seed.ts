/**
 * Idempotent seed: creates the dashboard admin (spec gap 2, docs/TDD.md 1.4) or, when the
 * username already exists, makes sure it is an ADMIN with the configured password.
 * Run with: npx prisma db seed
 */
import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

export interface SeedAdminOptions {
  username: string;
  password: string;
  bcryptRounds: number;
}

/** Minimal surface of PrismaClient used by the seed, so it can be unit-tested with a mock. */
export interface SeedUserDelegate {
  upsert(args: {
    where: { username: string };
    update: { role: Role; passwordHash: string };
    create: { username: string; role: Role; passwordHash: string };
  }): Promise<{ id: string; username: string; role: Role }>;
}

export type PasswordHasher = (password: string, rounds: number) => Promise<string>;

export function readSeedOptions(env: NodeJS.ProcessEnv): SeedAdminOptions {
  const username = env.ADMIN_USERNAME?.trim();
  const password = env.ADMIN_PASSWORD;
  const bcryptRounds = env.BCRYPT_ROUNDS === undefined ? 10 : Number(env.BCRYPT_ROUNDS);

  if (!username || username.length > 64) {
    throw new Error('ADMIN_USERNAME is required (1-64 characters)');
  }
  if (!password || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error(
      'ADMIN_PASSWORD is required (at least 8 characters and at most 72 UTF-8 bytes)',
    );
  }
  if (!Number.isInteger(bcryptRounds) || bcryptRounds < 4 || bcryptRounds > 15) {
    throw new Error('BCRYPT_ROUNDS must be an integer between 4 and 15');
  }
  return { username, password, bcryptRounds };
}

export async function seedAdmin(
  users: SeedUserDelegate,
  options: SeedAdminOptions,
  hash: PasswordHasher = (password, rounds) => bcrypt.hash(password, rounds),
): Promise<{ id: string; username: string; role: Role }> {
  const passwordHash = await hash(options.password, options.bcryptRounds);
  return users.upsert({
    where: { username: options.username },
    update: { role: Role.ADMIN, passwordHash },
    create: { username: options.username, role: Role.ADMIN, passwordHash },
  });
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const admin = await seedAdmin(prisma.user, readSeedOptions(process.env));
    console.log(`Seeded admin "${admin.username}" (${admin.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
