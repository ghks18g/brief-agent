import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Update, Start, Help, Command, On, Ctx } from 'nestjs-telegraf';
import { Context } from 'telegraf';
import { BriefingService } from '../briefing/briefing.service';
import { TelegramService } from './telegram.service';
import { AiService } from '../ai/ai.service';

@Update()
export class TelegramUpdate {
  private readonly logger = new Logger(TelegramUpdate.name);
  private readonly allowedChatId: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly briefingService: BriefingService,
    private readonly telegramService: TelegramService,
    private readonly aiService: AiService,
  ) {
    this.allowedChatId = this.configService.get<string>('telegram.allowedChatId', '');
  }

  private isAllowed(ctx: Context): boolean {
    if (!this.allowedChatId) return true;
    const chatId = ctx.chat?.id?.toString() ?? '';
    return chatId === this.allowedChatId;
  }

  @Start()
  async onStart(@Ctx() ctx: Context): Promise<void> {
    if (!this.isAllowed(ctx)) {
      await ctx.reply('⛔ 접근 권한이 없습니다.');
      return;
    }
    await ctx.reply(
      '👋 안녕하세요! Freddie Briefing Agent입니다.\n\n'
      + 'Gmail에서 nudget.app 뉴스레터를 조회하여 브리핑을 생성합니다.\n\n'
      + '명령어 또는 자연어로 요청하세요.\n'
      + '/help 명령어로 도움말을 확인하세요.',
    );
  }

  @Help()
  async onHelp(@Ctx() ctx: Context): Promise<void> {
    if (!this.isAllowed(ctx)) {
      await ctx.reply('⛔ 접근 권한이 없습니다.');
      return;
    }
    await ctx.reply(
      '📚 <b>사용 방법</b>\n\n'
      + '<b>명령어</b>\n'
      + '/brief - 최신 nudget 뉴스레터 브리핑\n'
      + '/brief_latest - 최신 nudget 뉴스레터 브리핑\n'
      + '/brief_weekly - 주간 nudget 요약 브리핑\n'
      + '/help - 도움말\n\n'
      + '<b>자연어 요청</b>\n'
      + '• "지난주 뉴스레터 요약해줘"\n'
      + '• "최신 브리핑 보여줘"\n'
      + '• "이번 주 AI 관련 소식만 정리해줘"',
      { parse_mode: 'HTML' },
    );
  }

  @Command('brief')
  async onBrief(@Ctx() ctx: Context): Promise<void> {
    await this.handleLatestBriefing(ctx);
  }

  @Command('brief_latest')
  async onBriefLatest(@Ctx() ctx: Context): Promise<void> {
    await this.handleLatestBriefing(ctx);
  }

  @Command('brief_weekly')
  async onBriefWeekly(@Ctx() ctx: Context): Promise<void> {
    if (!this.isAllowed(ctx)) {
      await ctx.reply('⛔ 접근 권한이 없습니다.');
      return;
    }

    const typing = this.telegramService.startTypingIndicator(ctx);
    try {
      const html = await this.briefingService.getWeeklyBriefing();
      typing.stop();
      await this.telegramService.sendHtmlMessage(ctx, html);
    } catch (err) {
      typing.stop();
      this.logger.error('Weekly briefing failed', err instanceof Error ? err.message : String(err));
      await this.telegramService.sendErrorMessage(ctx, '주간 브리핑 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    }
  }

  @On('text')
  async onText(@Ctx() ctx: Context): Promise<void> {
    if (!this.isAllowed(ctx)) {
      await ctx.reply('⛔ 접근 권한이 없습니다.');
      return;
    }

    const msg = ctx.message;
    if (!msg || !('text' in msg)) return;

    const text = msg.text;
    if (text.startsWith('/')) return;

    const typing = this.telegramService.startTypingIndicator(ctx);
    try {
      const response = await this.aiService.processMessage(text);
      typing.stop();
      await this.telegramService.sendHtmlMessage(ctx, response);
    } catch (err) {
      typing.stop();
      this.logger.error('AI message processing failed', err instanceof Error ? err.message : String(err));
      await this.telegramService.sendErrorMessage(ctx, '메시지 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    }
  }

  private async handleLatestBriefing(ctx: Context): Promise<void> {
    if (!this.isAllowed(ctx)) {
      await ctx.reply('⛔ 접근 권한이 없습니다.');
      return;
    }

    const typing = this.telegramService.startTypingIndicator(ctx);
    try {
      const html = await this.briefingService.getLatestBriefing();
      typing.stop();
      await this.telegramService.sendHtmlMessage(ctx, html);
    } catch (err) {
      typing.stop();
      this.logger.error('Latest briefing failed', err instanceof Error ? err.message : String(err));
      await this.telegramService.sendErrorMessage(ctx, '브리핑 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    }
  }
}
