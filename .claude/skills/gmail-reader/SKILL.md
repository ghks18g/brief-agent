---
name: gmail-reader
description: Google Workspace CLI(gws)를 사용하여 사용자의 Gmail 메일을 조회합니다. 메일 목록 확인, 메일 상세 내용 읽기, 검색, 트리아지 등을 수행할 때 사용합니다.
allowed-tools: Bash, Read, Write
user-invocable: true
argument-hint: [query or label]
---

# Gmail Reader Skill

Google Workspace CLI(`gws`)를 사용하여 Gmail 메일을 조회하고, 본문을 디코딩하여 제공합니다.

## 사전 요구사항

- Google Workspace CLI 설치: https://github.com/googleworkspace/cli
- 인증 완료: `gws auth setup` → `gws auth login`

## gws 명령어

### 메일 목록 조회

```bash
gws gmail users messages list --params '{"userId": "me"}'
```

### 메일 검색 (쿼리)

```bash
gws gmail users messages list --params '{"userId": "me", "q": "$ARGUMENTS"}'
```

### 특정 메일 상세 조회

```bash
gws gmail users messages get --params '{"userId": "me", "id": "MESSAGE_ID"}'
```

### 읽지 않은 메일 트리아지

```bash
gws gmail +triage
```

## Gmail 검색 쿼리 예시

| 쿼리 | 설명 |
|------|------|
| `newer_than:1d` | 최근 1일 이내 메일 |
| `newer_than:7d` | 최근 7일 이내 메일 |
| `from:someone@example.com` | 특정 발신자 메일 |
| `subject:회의` | 제목에 "회의" 포함 |
| `is:unread` | 읽지 않은 메일 |
| `has:attachment` | 첨부파일 있는 메일 |
| `label:important` | 중요 라벨 메일 |

## 메일 본문 디코딩

gws가 반환하는 메일 본문은 base64url 인코딩되어 있습니다.
디코딩이 필요한 경우 아래 방법을 사용합니다:

```typescript
// Node.js
const decoded = Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf-8');
```

## 전용 스크립트

`scripts/` 디렉토리에 발신자별 조회 스크립트가 있습니다.
기본 출력은 JSON (NestJS 백엔드 연동용), `--output telegram` 옵션으로 Telegram HTML 출력도 가능합니다.

| 스크립트 | 대상 | 사용법 |
|----------|------|--------|
| `scripts/fetch-latest-nudget.ts` | nudget.app 최신 | `npx tsx scripts/fetch-latest-nudget.ts [count] [--before YYYY/MM/DD] [--output telegram]` |
| `scripts/fetch-weekly-nudget.ts` | nudget.app 주간 | `npx tsx scripts/fetch-weekly-nudget.ts --from YYYY/MM/DD --to YYYY/MM/DD` |

새로운 발신자 전용 스크립트를 추가할 때는 동일한 패턴(JSON stdout)을 따릅니다.

## 페이지네이션

- `--page-all` : 모든 페이지를 자동으로 순회 (NDJSON 출력)
- `--page-limit <N>` : 최대 페이지 수 제한 (기본값: 10)
- `--page-delay <MS>` : 페이지 간 지연 시간 (기본값: 100ms)

## 주의사항

- 개인 메일 데이터를 다루므로 민감 정보를 외부에 노출하지 않습니다
- 조회 결과를 파일로 저장할 때는 `.gitignore`에 포함된 경로에만 저장합니다
- 메일 삭제, 이동 등 변경 작업은 이 skill의 범위에 포함되지 않습니다 (읽기 전용)
