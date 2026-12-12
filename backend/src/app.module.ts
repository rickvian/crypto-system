import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { HealthController } from './presentation/controllers/health.controller';

/**
 * Root module. Feature modules are added phase by phase (see docs/DEVELOPMENT_PLAYBOOK.md).
 */
@Module({
  imports: [AppConfigModule, PrismaModule],
  controllers: [HealthController],
})
export class AppModule {}
