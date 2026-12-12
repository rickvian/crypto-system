import { Controller, Get, HttpCode, Inject, ServiceUnavailableException } from '@nestjs/common';
import {
  DATABASE_HEALTH_PROBE,
  DatabaseHealthProbe,
} from '../../application/ports/database-health-probe.port';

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
  constructor(
    @Inject(DATABASE_HEALTH_PROBE)
    private readonly healthProbe: DatabaseHealthProbe,
  ) {}

  @Get()
  @HttpCode(200)
  async check(): Promise<HealthResponse> {
    if (!(await this.healthProbe.isHealthy())) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        message: 'Database unavailable',
        error: 'Service Unavailable',
      });
    }
    return { status: 'ok', database: 'up' };
  }
}
