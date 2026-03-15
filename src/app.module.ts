import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TelegrafModule } from 'nestjs-telegraf';
import configuration from './config/configuration';
import { validate } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { TelegramModule } from './telegram/telegram.module';
import { BriefingModule } from './briefing/briefing.module';
import { ScriptsModule } from './scripts/scripts.module';
import { AiModule } from './ai/ai.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate,
    }),
    TelegrafModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        token: config.getOrThrow<string>('telegram.botToken'),
        options: {
          handlerTimeout: config.get<number>('ai.claudeTimeoutMs', 120_000) + 30_000,
        },
      }),
    }),
    HealthModule,
    TelegramModule,
    BriefingModule,
    ScriptsModule,
    AiModule,
  ],
})
export class AppModule {}
