import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';

/**
 * Root module. Feature modules are added phase by phase (see docs/DEVELOPMENT_PLAYBOOK.md).
 */
@Module({
  imports: [AppConfigModule, PrismaModule],
})
export class AppModule {}
