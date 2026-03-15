import { Module } from '@nestjs/common';
import { ScriptsModule } from '../scripts/scripts.module';
import { BriefingService } from './briefing.service';

@Module({
  imports: [ScriptsModule],
  providers: [BriefingService],
  exports: [BriefingService],
})
export class BriefingModule {}
