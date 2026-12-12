import { Global, Module } from '@nestjs/common';
import { DATABASE_HEALTH_PROBE } from '../../application/ports/database-health-probe.port';
import { PrismaService } from './prisma.service';

/** Global so repositories and ports in any feature module can bind to PrismaService. */
@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: DATABASE_HEALTH_PROBE,
      useExisting: PrismaService,
    },
  ],
  exports: [PrismaService, DATABASE_HEALTH_PROBE],
})
export class PrismaModule {}
