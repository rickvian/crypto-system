import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config.module';

/**
 * Root module. Feature modules are added phase by phase (see docs/DEVELOPMENT_PLAYBOOK.md).
 */
@Module({
  imports: [AppConfigModule],
})
export class AppModule {}
