import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { request } from 'http';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly proxyUrl: string;
  private readonly claudeTimeoutMs: number;

  constructor(private readonly configService: ConfigService) {
    this.proxyUrl = this.configService.get<string>('ai.claudeProxyUrl', 'http://host.docker.internal:3001');
    this.claudeTimeoutMs = this.configService.get<number>('ai.claudeTimeoutMs', 120_000);
  }

  async processMessage(userMessage: string): Promise<string> {
    const startTime = Date.now();

    const prompt = this.buildPrompt(userMessage);
    this.logger.log(`Processing message: "${userMessage.substring(0, 50)}..."`);

    const response = await this.callProxy(prompt);

    const duration = Date.now() - startTime;
    this.logger.log(`Message processed in ${duration}ms`);

    return response;
  }

  private buildPrompt(userMessage: string): string {
    return [
      '당신은 Freddie Briefing Agent입니다.',
      '사용자의 Gmail 뉴스레터 브리핑 요청을 처리합니다.',
      '',
      '규칙:',
      '- 프로젝트의 gmail-reader skill과 scripts/ 디렉토리의 헬퍼 스크립트를 활용하세요.',
      '- nudget.app 뉴스레터 조회: npx tsx scripts/fetch-latest-nudget.ts [count] [--before YYYY/MM/DD]',
      '- 주간 조회: npx tsx scripts/fetch-weekly-nudget.ts --from YYYY/MM/DD --to YYYY/MM/DD',
      '- 스크립트는 JSON을 출력합니다. --output telegram 옵션으로 Telegram HTML 출력도 가능합니다.',
      '- 응답은 Telegram HTML 형식으로 작성하세요.',
      '- 사용 가능한 태그: <b>, <i>, <a href="">, <blockquote>',
      '- 간결하고 핵심적으로 작성하세요.',
      '- 오늘 날짜: ' + new Date().toISOString().split('T')[0],
      '',
      `사용자 요청: ${userMessage}`,
    ].join('\n');
  }

  private callProxy(prompt: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const url = new URL('/claude', this.proxyUrl);
      const body = JSON.stringify({
        prompt,
        allowedTools: 'Bash(npx:*,node:*)',
        timeoutMs: this.claudeTimeoutMs,
      });

      const req = request(
        {
          hostname: url.hostname,
          port: url.port,
          path: url.pathname,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
          },
          timeout: this.claudeTimeoutMs + 10_000,
        },
        (res) => {
          let data = '';
          res.on('data', (chunk: string) => { data += chunk; });
          res.on('end', () => {
            try {
              const parsed = JSON.parse(data) as { success: boolean; response?: string; error?: string; durationMs?: number };
              if (parsed.success && parsed.response) {
                resolve(parsed.response);
              } else {
                reject(new Error(parsed.error ?? 'Claude 프록시 응답 오류'));
              }
            } catch {
              reject(new Error('Claude 프록시 응답 파싱 실패'));
            }
          });
        },
      );

      req.on('error', (err) => {
        reject(new Error(`Claude 프록시 연결 실패: ${err.message}. 호스트에서 claude-proxy가 실행 중인지 확인하세요.`));
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Claude 프록시 응답 시간 초과'));
      });

      req.write(body);
      req.end();
    });
  }
}
