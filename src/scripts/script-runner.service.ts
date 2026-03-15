import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { execFile } from 'child_process';
import { resolve } from 'path';
import type { ScriptResult, LatestNudgetOutput, WeeklyNudgetOutput } from '../briefing/interfaces/nudget.interfaces';

@Injectable()
export class ScriptRunnerService {
  private readonly logger = new Logger(ScriptRunnerService.name);
  private readonly timeoutLatestMs: number;
  private readonly timeoutWeeklyMs: number;
  private readonly scriptsDir: string;

  constructor(private readonly configService: ConfigService) {
    this.timeoutLatestMs = this.configService.get<number>('script.timeoutLatestMs', 15000);
    this.timeoutWeeklyMs = this.configService.get<number>('script.timeoutWeeklyMs', 30000);
    this.scriptsDir = resolve(process.cwd(), 'scripts');
  }

  async runLatestNudget(before?: string): Promise<ScriptResult<LatestNudgetOutput>> {
    const args = [resolve(this.scriptsDir, 'fetch-latest-nudget.ts')];
    if (before) {
      args.push('--before', before);
    }

    return this.executeScript<LatestNudgetOutput>(args, this.timeoutLatestMs);
  }

  async runWeeklyNudget(from: string, to: string): Promise<ScriptResult<WeeklyNudgetOutput>> {
    const args = [
      resolve(this.scriptsDir, 'fetch-weekly-nudget.ts'),
      '--from', from,
      '--to', to,
    ];

    return this.executeScript<WeeklyNudgetOutput>(args, this.timeoutWeeklyMs);
  }

  private executeScript<T>(scriptArgs: string[], timeout: number): Promise<ScriptResult<T>> {
    const startTime = Date.now();

    return new Promise((resolvePromise) => {
      const npxPath = 'npx';
      const fullArgs = ['tsx', ...scriptArgs];

      this.logger.log(`Executing script: ${scriptArgs[0]}`);

      execFile(npxPath, fullArgs, { timeout, cwd: process.cwd() }, (error, stdout, stderr) => {
        const durationMs = Date.now() - startTime;

        if (error) {
          const message = error.killed
            ? `Script timed out after ${timeout}ms`
            : `Script execution failed: ${error.message}`;

          this.logger.error(message);

          resolvePromise({
            success: false,
            error: message,
            durationMs,
          });
          return;
        }

        try {
          const data = JSON.parse(stdout) as T;
          this.logger.log(`Script completed in ${durationMs}ms`);

          resolvePromise({
            success: true,
            data,
            durationMs,
          });
        } catch (parseError) {
          this.logger.error('Failed to parse script output as JSON');

          resolvePromise({
            success: false,
            error: 'Script output is not valid JSON',
            durationMs,
          });
        }
      });
    });
  }
}
