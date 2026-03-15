import { Injectable, Logger } from '@nestjs/common';
import { Context } from 'telegraf';
import { splitMessage } from './formatters/telegram-html.formatter';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);

  /**
   * typing 인디케이터를 4초 간격으로 유지하는 핸들을 반환합니다.
   * 작업 완료 후 반드시 stop()을 호출하세요.
   */
  startTypingIndicator(ctx: Context): { stop: () => void } {
    const sendAction = () => {
      ctx.sendChatAction('typing').catch(() => {});
    };

    sendAction();
    const interval = setInterval(sendAction, 4_000);

    return {
      stop: () => clearInterval(interval),
    };
  }

  async sendProcessingMessage(ctx: Context, text = '⏳ 처리 중입니다. 잠시만 기다려주세요...'): Promise<void> {
    try {
      await ctx.reply(text);
    } catch (err) {
      this.logger.error('Failed to send processing message', err instanceof Error ? err.message : String(err));
    }
  }

  async sendHtmlMessage(ctx: Context, html: string): Promise<void> {
    const parts = splitMessage(html);
    for (const part of parts) {
      try {
        await ctx.reply(part, { parse_mode: 'HTML' });
      } catch (err) {
        this.logger.error('Failed to send HTML message part', err instanceof Error ? err.message : String(err));
        await ctx.reply('❌ 메시지 전송 중 오류가 발생했습니다.');
        break;
      }
    }
  }

  async sendErrorMessage(ctx: Context, userMessage: string): Promise<void> {
    try {
      await ctx.reply(`❌ ${userMessage}`);
    } catch (err) {
      this.logger.error('Failed to send error message', err instanceof Error ? err.message : String(err));
    }
  }
}
