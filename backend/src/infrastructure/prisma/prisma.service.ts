import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { DatabaseHealthProbe } from '../../application/ports/database-health-probe.port';

/**
 * Single PrismaClient for the app. Connects on startup and disconnects on shutdown so the
 * connection pool is not leaked. DATABASE_URL is validated by the config module first.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy, DatabaseHealthProbe
{
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /** Adapter for the DATABASE_HEALTH_PROBE port: lightweight connectivity check used by GET /health. */
  async isHealthy(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
