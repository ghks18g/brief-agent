import { Module } from '@nestjs/common';
import { BriefingModule } from '../briefing/briefing.module';
import { AiModule } from '../ai/ai.module';
import { TelegramUpdate } from './telegram.update';
import { TelegramService } from './telegram.service';

@Module({
  imports: [BriefingModule, AiModule],
  providers: [TelegramUpdate, TelegramService],
})
export class TelegramModule {}
