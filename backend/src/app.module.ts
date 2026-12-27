import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { AdminModule } from './modules/admin.module';
import { AuthModule } from './modules/auth.module';
import { ReportsModule } from './modules/reports.module';
import { UserModule } from './modules/user.module';
import { WalletModule } from './modules/wallet.module';
import { HealthController } from './presentation/controllers/health.controller';

/**
 * Root module. Feature modules are added phase by phase (see docs/DEVELOPMENT_PLAYBOOK.md).
 */
@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    AuthModule,
    UserModule,
    WalletModule,
    ReportsModule,
    AdminModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
