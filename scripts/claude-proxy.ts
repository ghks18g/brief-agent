#!/usr/bin/env npx tsx

/**
 * Claude CLI 프록시 서버
 * Docker 컨테이너에서 호스트의 Claude CLI를 호출할 수 있도록 HTTP 엔드포인트를 제공합니다.
 *
 * Usage:
 *   npx tsx scripts/claude-proxy.ts [--port 3001]
 *
 * API:
 *   POST /claude
 *   Body: { "prompt": "...", "allowedTools": "Bash(npx:*)", "timeoutMs": 120000 }
 *   Response: { "success": true, "response": "...", "durationMs": 1234 }
 */

import { createServer, IncomingMessage, ServerResponse } from 'http';
import { spawn } from 'child_process';
import { resolve } from 'path';

const PORT = parseInt(process.argv.find((_, i, a) => a[i - 1] === '--port') ?? '3001', 10);
const PROJECT_ROOT = resolve(__dirname, '..');

interface ClaudeRequest {
  prompt: string;
  allowedTools?: string;
  timeoutMs?: number;
}

function runClaude(req: ClaudeRequest): Promise<{ response: string; durationMs: number }> {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const timeout = req.timeoutMs ?? 120_000;

    const args = ['-p', '--output-format', 'text'];
    if (req.allowedTools) {
      args.push('--allowedTools', req.allowedTools);
    }

    const child = spawn('claude', args, {
      cwd: PROJECT_ROOT,
      env: { ...process.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (data: Buffer) => { stdout += data.toString(); });
    child.stderr.on('data', (data: Buffer) => { stderr += data.toString(); });

    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Timeout after ${timeout}ms`));
    }, timeout);

    child.on('close', (code) => {
      clearTimeout(timer);
      const durationMs = Date.now() - startTime;
      if (code === 0) {
        resolve({ response: stdout.trim(), durationMs });
      } else {
        reject(new Error(`Exit code ${code}: ${stderr.substring(0, 300)}`));
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.stdin.write(req.prompt);
    child.stdin.end();
  });
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString()));
    req.on('error', reject);
  });
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  // Health check
  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', service: 'claude-proxy' }));
    return;
  }

  // Claude endpoint
  if (req.method === 'POST' && req.url === '/claude') {
    try {
      const body = await readBody(req);
      const request: ClaudeRequest = JSON.parse(body);

      if (!request.prompt) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'prompt is required' }));
        return;
      }

      console.log(`[${new Date().toISOString()}] Processing: "${request.prompt.substring(0, 60)}..."`);

      const result = await runClaude(request);

      console.log(`[${new Date().toISOString()}] Done in ${result.durationMs}ms`);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, ...result }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[${new Date().toISOString()}] Error: ${message}`);

      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: message }));
    }
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, () => {
  console.log(`Claude proxy listening on http://localhost:${PORT}`);
  console.log(`Project root: ${PROJECT_ROOT}`);
});
