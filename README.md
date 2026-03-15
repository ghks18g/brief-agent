# Freddie Briefing Agent

Gmail에서 뉴스레터를 조회하여 Telegram으로 브리핑을 전송하는 NestJS 백엔드입니다.
슬래시 명령으로 빠른 조회, 자연어 메시지로 요약/분석을 요청할 수 있습니다.

## 아키텍처

```
┌─ 호스트 ──────────────────────────────────────────┐
│                                                    │
│  claude-proxy (:3001)                              │
│    └→ claude CLI (로컬 인증)                        │
│       └→ 프로젝트 skill/agent 참조                  │
│       └→ Bash 도구로 스크립트 실행                   │
│                                                    │
├─ Docker ──────────────────────────────────────────┤
│                                                    │
│  NestJS App (:4000)                                │
│    ├→ Telegraf (long polling)                       │
│    │    ├→ /brief, /brief_latest, /brief_weekly    │
│    │    │    └→ ScriptRunner → gws → Gmail API     │
│    │    └→ 자연어 텍스트                             │
│    │         └→ AiService → HTTP → 프록시 → Claude  │
│    ├→ scripts/ (gws → Gmail → JSON)                │
│    └→ GET /health                                  │
│                                                    │
│  볼륨: ~/.config/gws (Gmail OAuth)                  │
└────────────────────────────────────────────────────┘
```

### 요청 흐름별 소요 시간

| 입력 | 경로 | 소요 시간 |
|------|------|-----------|
| `/brief` `/brief_latest` | ScriptRunner → gws → Telegram HTML | ~2초 |
| `/brief_weekly` | ScriptRunner → gws → Telegram HTML | ~4초 |
| 자연어 메시지 | AiService → 프록시 → Claude CLI → 스크립트 + 요약 | ~30초 |

## 사전 준비

### 1. Google Workspace CLI

```bash
npm install -g @googleworkspace/cli
gws auth setup    # Google Cloud 프로젝트 설정 (최초 1회)
gws auth login    # OAuth 로그인
```

### 2. Claude Code CLI

자연어 처리 기능에 필요합니다.

```bash
npm install -g @anthropic-ai/claude-code
claude         # 최초 인증
```

### 3. Telegram Bot 생성

1. [@BotFather](https://t.me/BotFather)에게 `/newbot` 명령
2. 봇 이름과 username 설정
3. 발급된 Bot Token 복사
4. 봇에게 아무 메시지를 보낸 후 아래 URL에서 chat id 확인:
   ```
   https://api.telegram.org/bot<TOKEN>/getUpdates
   ```

### 4. 환경변수

```bash
cp .env.example .env
```

```env
NODE_ENV=development
PORT=4000

# Telegram
TELEGRAM_BOT_TOKEN=your-bot-token
TELEGRAM_ALLOWED_CHAT_ID=your-chat-id

# Nudget
NUDGET_DEFAULT_FROM=nudget.app

# Script timeouts
SCRIPT_TIMEOUT_LATEST_MS=15000
SCRIPT_TIMEOUT_WEEKLY_MS=30000

# Claude (자연어 처리)
CLAUDE_TIMEOUT_MS=120000
CLAUDE_PROXY_URL=http://host.docker.internal:3001
```

## 실행

### Docker (권장)

```bash
# 터미널 1: Claude 프록시 (호스트)
npm run claude-proxy

# 터미널 2: 백엔드 (Docker)
docker compose up -d
```

### 로컬

```bash
npm install
npm run start:dev
```

로컬 실행 시 `CLAUDE_PROXY_URL=http://localhost:3001`로 설정하거나,
AiService가 직접 Claude CLI를 호출하도록 코드를 전환할 수 있습니다.

### 종료

```bash
# Docker 앱 종료
docker compose down

# 프록시 종료 (백그라운드 실행 시)
kill $(lsof -ti:3001)
```

## 사용법

### 슬래시 명령

| 명령어 | 설명 |
|--------|------|
| `/start` | 봇 소개 |
| `/help` | 도움말 |
| `/brief` | 최신 nudget 뉴스레터 브리핑 |
| `/brief_latest` | 최신 nudget 뉴스레터 브리핑 |
| `/brief_weekly` | 주간 nudget 뉴스레터 요약 |

### 자연어 메시지

명령어 대신 자연어로 요청할 수 있습니다:

- "최신 뉴스레터 보여줘"
- "지난주 주간 브리핑 요약해줘"
- "이번 주 AI 관련 소식만 정리해줘"
- "nudget 뉴스레터에서 Temporal API 관련 내용 찾아줘"

자연어 요청은 호스트의 Claude CLI가 프로젝트 skill을 참조하여 스크립트를 실행하고 결과를 요약합니다.

## 프로젝트 구조

```
brief-agent/
├─ src/
│  ├─ main.ts                          # NestJS 부트스트랩
│  ├─ app.module.ts                    # 루트 모듈
│  ├─ config/
│  │  ├─ configuration.ts              # 환경변수 구조화
│  │  └─ env.validation.ts             # 환경변수 검증
│  ├─ telegram/
│  │  ├─ telegram.module.ts
│  │  ├─ telegram.update.ts            # 명령/텍스트 핸들러
│  │  ├─ telegram.service.ts           # 메시지 전송, typing 인디케이터
│  │  └─ formatters/
│  │     └─ telegram-html.formatter.ts # HTML 이스케이프, 메시지 분할
│  ├─ briefing/
│  │  ├─ briefing.module.ts
│  │  ├─ briefing.service.ts           # 비즈니스 오케스트레이션
│  │  └─ interfaces/
│  │     └─ nudget.interfaces.ts       # 타입 정의
│  ├─ scripts/
│  │  ├─ scripts.module.ts
│  │  └─ script-runner.service.ts      # execFile 기반 스크립트 실행
│  ├─ ai/
│  │  ├─ ai.module.ts
│  │  └─ ai.service.ts                 # Claude 프록시 HTTP 호출
│  └─ health/
│     ├─ health.module.ts
│     └─ health.controller.ts          # GET /health
├─ scripts/
│  ├─ fetch-latest-nudget.ts           # nudget 최신 조회 (JSON/Telegram HTML)
│  ├─ fetch-weekly-nudget.ts           # nudget 주간 조회 (JSON)
│  └─ claude-proxy.ts                  # Claude CLI HTTP 프록시
├─ .claude/
│  ├─ skills/gmail-reader/SKILL.md     # Gmail 조회 skill
│  └─ agents/briefing-agent/agent.md   # 브리핑 에이전트
├─ .env.example
├─ Dockerfile
├─ docker-compose.yml
├─ tsconfig.json
├─ nest-cli.json
└─ CLAUDE.md
```

## Helper Scripts

```bash
# 최신 1건 (JSON)
npx tsx scripts/fetch-latest-nudget.ts

# 최신 1건 (Telegram HTML)
npx tsx scripts/fetch-latest-nudget.ts --output telegram

# 최신 3건
npx tsx scripts/fetch-latest-nudget.ts 3

# 특정 날짜 이전
npx tsx scripts/fetch-latest-nudget.ts 1 --before 2026/03/13

# 주간 조회
npx tsx scripts/fetch-weekly-nudget.ts --from 2026/03/10 --to 2026/03/17
```

## Health Check

```bash
# NestJS 앱
curl http://localhost:4000/health

# Claude 프록시
curl http://localhost:3001/health
```

## 트러블슈팅

### gws 인증 오류

```bash
gws auth login   # 재인증
```

### Bot Token 오류

BotFather에서 토큰을 재발급하고 `.env`의 `TELEGRAM_BOT_TOKEN`을 업데이트하세요.

### 자연어 처리 실패

1. 프록시가 실행 중인지 확인: `curl http://localhost:3001/health`
2. Docker에서 프록시 연결 확인: `docker exec freddie-briefing-agent wget -qO- http://host.docker.internal:3001/health`
3. 호스트에서 Claude CLI 인증 확인: `echo "test" | claude -p --output-format text`

### 스크립트 timeout

`.env`에서 `SCRIPT_TIMEOUT_LATEST_MS`, `SCRIPT_TIMEOUT_WEEKLY_MS` 값을 늘리세요.

### Telegraf handler timeout

자연어 처리가 오래 걸리면 Telegraf의 `handlerTimeout`에 걸릴 수 있습니다.
`CLAUDE_TIMEOUT_MS`를 늘리면 `handlerTimeout`도 자동으로 조정됩니다.

### 메시지가 안 오는 경우

- `TELEGRAM_ALLOWED_CHAT_ID`가 정확한지 확인
- 비워두면 모든 사용자에게 응답합니다 (개발 모드)

### Docker에서 gws 실패

호스트의 gws 인증이 만료되었을 수 있습니다. 호스트에서 `gws auth login` 후 컨테이너를 재시작하세요.
