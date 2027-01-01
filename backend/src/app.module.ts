import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AppConfigModule } from './config/app-config.module';
import { EnvironmentVariables } from './config/env.validation';
import { buildLoggerModuleParams } from './config/logger.config';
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
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
        buildLoggerModuleParams(config.get('NODE_ENV', { infer: true })),
    }),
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
