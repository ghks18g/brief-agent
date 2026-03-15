FROM node:20-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json nest-cli.json ./
COPY src/ src/

RUN npm run build

FROM node:20-alpine AS runner

WORKDIR /app

# gws CLI 설치 (Gmail 조회용 스크립트)
RUN npm install -g @googleworkspace/cli

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist dist/
COPY scripts/ scripts/

EXPOSE 3000

CMD ["node", "dist/main"]
