export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN ?? '',
    allowedChatId: process.env.TELEGRAM_ALLOWED_CHAT_ID ?? '',
  },
  nudget: {
    defaultFrom: process.env.NUDGET_DEFAULT_FROM ?? 'nudget.app',
  },
  script: {
    timeoutLatestMs: parseInt(process.env.SCRIPT_TIMEOUT_LATEST_MS ?? '15000', 10),
    timeoutWeeklyMs: parseInt(process.env.SCRIPT_TIMEOUT_WEEKLY_MS ?? '30000', 10),
  },
  ai: {
    claudeTimeoutMs: parseInt(process.env.CLAUDE_TIMEOUT_MS ?? '120000', 10),
    claudeProxyUrl: process.env.CLAUDE_PROXY_URL ?? 'http://host.docker.internal:3001',
  },
});
