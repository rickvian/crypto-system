import { Global, Module } from '@nestjs/common';
import { DATABASE_HEALTH_PROBE } from '../../application/ports/database-health-probe.port';
import { USER_REPOSITORY } from '../../domain/repositories/user.repository';
import { PrismaService } from './prisma.service';
import { PrismaUserRepository } from './repositories/prisma-user.repository';

/**
 * Global persistence module: PrismaService plus the repository adapters, each bound to its
 * port token so feature modules depend only on domain and application interfaces.
 */
@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: DATABASE_HEALTH_PROBE,
      useExisting: PrismaService,
    },
    {
      provide: USER_REPOSITORY,
      useClass: PrismaUserRepository,
    },
  ],
  exports: [PrismaService, DATABASE_HEALTH_PROBE, USER_REPOSITORY],
})
export class PrismaModule {}
