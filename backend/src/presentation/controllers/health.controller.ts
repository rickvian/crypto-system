import { Controller, Get, HttpCode, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

export interface HealthResponse {
  status: 'ok';
  database: 'up';
}

/**
 * Liveness and readiness probe for local runs and the Railway deployment.
 * Returns 503 when PostgreSQL is unreachable so the platform does not route traffic to a broken instance.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @HttpCode(200)
  async check(): Promise<HealthResponse> {
    if (!(await this.prisma.isHealthy())) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        message: 'Database unavailable',
        error: 'Service Unavailable',
      });
    }
    return { status: 'ok', database: 'up' };
  }
}
