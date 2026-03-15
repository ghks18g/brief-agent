#!/usr/bin/env npx tsx

/**
 * nudget.app 뉴스레터를 조회합니다.
 *
 * 기본 출력: JSON (NestJS 서비스 연동용)
 * --output telegram 옵션: 기존 Telegram HTML 출력 (하위 호환)
 *
 * Usage:
 *   npx tsx fetch-latest-nudget.ts [count] [--before YYYY/MM/DD] [--output telegram]
 *
 * Examples:
 *   npx tsx fetch-latest-nudget.ts          # 최신 1건, JSON
 *   npx tsx fetch-latest-nudget.ts 3        # 최신 3건, JSON
 *   npx tsx fetch-latest-nudget.ts 1 --before 2026/03/13
 *   npx tsx fetch-latest-nudget.ts --output telegram  # 기존 Telegram HTML
 */

import { execSync } from "child_process";

// ── Gmail types ──

interface GmailHeader { name: string; value: string }
interface GmailBody { size: number; data?: string }
interface GmailPart { mimeType: string; body: GmailBody; parts?: GmailPart[] }
interface GmailMessage {
  id: string;
  payload: { headers: GmailHeader[]; body: GmailBody; parts?: GmailPart[]; mimeType: string };
}
interface GmailListResponse {
  messages?: Array<{ id: string; threadId: string }>;
}

// ── Gmail helpers ──

function gws(command: string): string {
  return execSync(`gws ${command}`, { encoding: "utf-8", timeout: 30_000 }).trim();
}

function decodeBase64Url(data: string): string {
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8");
}

function findBodyData(part: GmailPart | GmailMessage["payload"], mime: string): string | null {
  if (part.body?.data && (part as GmailPart).mimeType === mime) return decodeBase64Url(part.body.data);
  if (part.parts) {
    for (const sub of part.parts) {
      const r = findBodyData(sub, mime);
      if (r) return r;
    }
  }
  return null;
}

function getHeader(headers: GmailHeader[], name: string): string {
  return headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
}

// ── Date helpers ──

function toKST(dateStr: string): string {
  const d = new Date(dateStr);
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  const dow = days[kst.getUTCDay()];
  const hh = String(kst.getUTCHours()).padStart(2, "0");
  const mm = String(kst.getUTCMinutes()).padStart(2, "0");
  return `${y}년 ${m}월 ${day}일 (${dow}) ${hh}:${mm} KST`;
}

// ── Telegram HTML escaping ──

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// ── Newsletter parser (Telegram HTML) ──

function parseToTelegramHTML(body: string, date: string): string {
  const lines = body.split("\n");
  const out: string[] = [];

  let title = "";
  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === "NUDGET" || line === "" || line === "----------------------------------------") continue;
    if (line.startsWith("📌")) continue;
    title = line;
    i++;
    break;
  }

  out.push(`<b>📰 NUDGET 뉴스레터</b>`);
  out.push(`<b>${esc(title)}</b>`);
  out.push(``);
  out.push(`🕐 <b>수신일:</b> ${esc(toKST(date))}`);
  out.push(``);

  for (; i < lines.length; i++) {
    if (lines[i].trim() === "오늘의 핵심") { i++; break; }
  }

  const coreLines: string[] = [];
  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line && /\(\d+건\)$/.test(line)) break;
    if (line) coreLines.push(line);
  }
  if (coreLines.length) {
    out.push(`━━━━━━━━━━━━━━━━`);
    out.push(`<b>📌 오늘의 핵심</b>`);
    out.push(``);
    out.push(esc(coreLines.join(" ")));
    out.push(``);
  }

  for (; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("이 브리핑은 Nudget에서")) break;
    if (trimmed === "----------------------------------------") continue;
    if (trimmed === "") continue;

    if (/\(\d+건\)$/.test(trimmed) && !trimmed.startsWith("*") && !trimmed.startsWith("📎")) {
      out.push(`━━━━━━━━━━━━━━━━`);
      out.push(`<b>📂 ${esc(trimmed)}</b>`);
      out.push(``);
      continue;
    }

    if (trimmed.startsWith("📎")) {
      out.push(``);
      out.push(`<b>📎 관련 아티클</b>`);
      out.push(``);
      i++;
      for (; i < lines.length; i++) {
        const aLine = lines[i].trim();
        if (aLine === "" && lines[i + 1]?.trim() === "") continue;
        if (aLine === "") continue;
        if (aLine.startsWith("📥") || aLine.startsWith("---") || aLine === "----------------------------------------") { i--; break; }
        if (/\(\d+건\)$/.test(aLine) && !aLine.startsWith("*")) { i--; break; }
        if (!aLine.startsWith("*") && !aLine.startsWith(" ") && !aLine.match(/https?:\/\//) && lines[i + 1]?.trim() && !lines[i + 1]?.trim().startsWith("*") && !lines[i + 1]?.trim().startsWith(" ")) {
          i--; break;
        }
        const articleMatch = aLine.match(/^\*\s+(.+?)\s+(https?:\/\/\S+)\s+via\s+(.+)$/);
        if (articleMatch) {
          const [, aTitle, aUrl, aSource] = articleMatch;
          out.push(`  • <a href="${esc(aUrl)}">${esc(aTitle)}</a> <i>via ${esc(aSource)}</i>`);
          continue;
        }
        if (/^\s+\S/.test(lines[i]) && !aLine.startsWith("*")) {
          out.push(`    ${esc(aLine)}`);
          continue;
        }
        if (aLine) { i--; break; }
      }
      out.push(``);
      continue;
    }

    if (trimmed.startsWith("📥")) {
      const urlMatch = trimmed.match(/(https?:\/\/\S+)/);
      if (urlMatch) {
        out.push(`📥 <a href="${esc(urlMatch[1])}">Inbox에서 보기</a>`);
      }
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quote = trimmed.replace(/^>\s*/, "");
      out.push(`<blockquote>${esc(quote)}</blockquote>`);
      continue;
    }

    if (trimmed.startsWith("* ") || trimmed.startsWith("*\t")) {
      const bullet = trimmed.replace(/^\*\s+/, "");
      out.push(`  • ${esc(bullet)}`);
      continue;
    }

    const nextLine = lines[i + 1]?.trim() ?? "";
    const isSubTitle = trimmed.length > 0
      && trimmed.length < 80
      && !trimmed.startsWith("*")
      && !trimmed.startsWith(">")
      && !trimmed.startsWith("📎")
      && !trimmed.startsWith("📥")
      && (nextLine === "" || (nextLine.length > 80) || nextLine.startsWith("*") || nextLine.startsWith(">"));

    if (isSubTitle && (nextLine !== "" || (lines[i + 2]?.trim()?.length ?? 0) > 0)) {
      const prevLine = lines[i - 1]?.trim() ?? "";
      if (prevLine === "" || prevLine === "----------------------------------------" || /\(\d+건\)$/.test(prevLine)) {
        out.push(`<b>▸ ${esc(trimmed)}</b>`);
        out.push(``);
        continue;
      }
    }

    if (trimmed) {
      out.push(esc(trimmed));
      out.push(``);
    }
  }

  return out.join("\n");
}

// ── CLI ──

interface CliArgs {
  count: number;
  before: string;
  output: "json" | "telegram";
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let count = 1;
  let before = "";
  let output: "json" | "telegram" = "json";

  const datePattern = /^\d{4}\/\d{2}\/\d{2}$/;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--before" && args[i + 1]) {
      const val = args[++i];
      if (!datePattern.test(val)) throw new Error(`Invalid date format: ${val}. Expected YYYY/MM/DD`);
      before = val;
    } else if (args[i] === "--output" && args[i + 1]) {
      const val = args[++i];
      if (val === "telegram") output = "telegram";
    } else if (/^\d+$/.test(args[i])) {
      count = parseInt(args[i], 10);
    }
  }

  return { count, before, output };
}

interface NewsletterJSON {
  id: string;
  subject: string;
  date: string;
  dateKST: string;
  body: string;
}

async function main() {
  const { count, before, output } = parseArgs();

  let query = "from:nudget.app";
  if (before) query += ` before:${before}`;

  const listParams = JSON.stringify({ userId: "me", q: query, maxResults: count });
  const listRaw = gws(`gmail users messages list --params '${listParams}'`);
  const listData: GmailListResponse = JSON.parse(listRaw);

  if (!listData.messages?.length) {
    if (output === "telegram") {
      console.log("nudget.app 메일을 찾을 수 없습니다.");
    } else {
      console.log(JSON.stringify({ newsletters: [] }));
    }
    process.exit(0);
  }

  const newsletters: NewsletterJSON[] = [];

  for (const msg of listData.messages) {
    const getParams = JSON.stringify({ userId: "me", id: msg.id });
    const msgRaw = gws(`gmail users messages get --params '${getParams}'`);
    const message: GmailMessage = JSON.parse(msgRaw);

    const date = getHeader(message.payload.headers, "Date");
    const subject = getHeader(message.payload.headers, "Subject");
    const body =
      findBodyData(message.payload, "text/plain") ??
      "(본문을 디코딩할 수 없습니다)";

    if (output === "telegram") {
      const telegramHTML = parseToTelegramHTML(body, date);
      console.log(telegramHTML);
      console.log("");
    } else {
      newsletters.push({
        id: msg.id,
        subject,
        date,
        dateKST: toKST(date),
        body,
      });
    }
  }

  if (output === "json") {
    console.log(JSON.stringify({ newsletters }));
  }
}

main().catch((err: Error) => {
  const isJson = process.argv.includes("--output") ? process.argv[process.argv.indexOf("--output") + 1] !== "telegram" : true;
  if (isJson) {
    console.log(JSON.stringify({ newsletters: [], error: err.message }));
  } else {
    console.error("Error:", err.message);
  }
  process.exit(1);
});
