/**
 * Runs before each integration test file (Jest setupFiles). Points the app at a fresh,
 * uniquely named PostgreSQL database and sets a complete, valid environment, so the
 * developer's backend/.env never decides what the tests touch.
 *
 * TEST_DATABASE_ADMIN_URL must reach a PostgreSQL server as a role allowed to CREATE DATABASE.
 * Default: the Docker Compose service (postgresql://wallet:wallet@localhost:5432/postgres).
 */
const adminUrl =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgresql://wallet:wallet@localhost:5432/postgres';
const databaseName = `wallet_it_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const databaseUrl = new URL(adminUrl);
databaseUrl.pathname = `/${databaseName}`;
databaseUrl.searchParams.set('schema', 'public');

Object.assign(process.env, {
  TEST_DATABASE_ADMIN_URL: adminUrl,
  TEST_DATABASE_NAME: databaseName,
  DATABASE_URL: databaseUrl.toString(),
  NODE_ENV: 'test',
  PORT: '9000',
  JWT_SECRET: 'integration-test-jwt-secret-at-least-32-characters',
  JWT_EXPIRES_IN: '24h',
  ADMIN_USERNAME: 'it-admin',
  ADMIN_PASSWORD: 'it-admin-password',
  // Lowest cost the env contract accepts, to keep the suite fast.
  BCRYPT_ROUNDS: '4',
  CORS_ORIGIN: 'http://localhost:5173',
});
