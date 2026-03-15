# Brief Agent

Gmail 브리핑 에이전트 프로젝트입니다.

## 개요

Google Workspace CLI(`gws`)를 활용하여 사용자의 Gmail을 조회하고 일일 브리핑을 생성하는 Claude Code 에이전트입니다.

## 사전 요구사항

- [Google Workspace CLI](https://github.com/googleworkspace/cli) 설치 및 OAuth 인증 완료
- `gws` 명령어가 시스템 PATH에 등록되어 있어야 함

```bash
npm install -g @googleworkspace/cli
gws auth setup
gws auth login
```

## 구조

```
.claude/
├── skills/
│   └── gmail-reader/     # Gmail 조회 skill
│       └── SKILL.md
└── agents/
    └── briefing-agent/   # 브리핑 에이전트
        └── agent.md
```

## 사용법

- `/gmail-reader` - Gmail 메일 직접 조회
- briefing-agent를 통해 자동 브리핑 생성
