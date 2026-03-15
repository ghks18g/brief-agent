import { Injectable, Logger } from '@nestjs/common';
import { ScriptRunnerService } from '../scripts/script-runner.service';
import { buildLatestMessage, buildWeeklyMessage } from '../telegram/formatters/telegram-html.formatter';

@Injectable()
export class BriefingService {
  private readonly logger = new Logger(BriefingService.name);

  constructor(private readonly scriptRunner: ScriptRunnerService) {}

  async getLatestBriefing(before?: string): Promise<string> {
    const result = await this.scriptRunner.runLatestNudget(before);

    if (!result.success || !result.data) {
      this.logger.error(`Latest briefing failed: ${result.error}`);
      throw new Error(
        result.error ?? '\ub274\uc2a4\ub808\ud130 \uc870\ud68c\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4.',
      );
    }

    return buildLatestMessage(result.data);
  }

  async getWeeklyBriefing(): Promise<string> {
    const { from, to } = this.getWeeklyDateRange();

    const result = await this.scriptRunner.runWeeklyNudget(from, to);

    if (!result.success || !result.data) {
      this.logger.error(`Weekly briefing failed: ${result.error}`);
      throw new Error(
        result.error ?? '\uc8fc\uac04 \ub274\uc2a4\ub808\ud130 \uc870\ud68c\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4.',
      );
    }

    return buildWeeklyMessage(result.data);
  }

  private getWeeklyDateRange(): { from: string; to: string } {
    const now = new Date();
    const today = new Date(now.getTime() + 9 * 60 * 60 * 1000); // KST

    const dayOfWeek = today.getUTCDay();
    const daysBack = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday = start of week

    const fromDate = new Date(today);
    fromDate.setUTCDate(today.getUTCDate() - daysBack);

    const toDate = new Date(today);
    toDate.setUTCDate(today.getUTCDate() + 1); // inclusive

    const formatDate = (d: Date): string => {
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}/${m}/${day}`;
    };

    return { from: formatDate(fromDate), to: formatDate(toDate) };
  }
}
