#!/usr/bin/env npx tsx

/**
 * 지정 기간의 nudget.app 뉴스레터를 조회하여 JSON으로 출력합니다.
 *
 * Usage:
 *   npx tsx fetch-weekly-nudget.ts --from YYYY/MM/DD --to YYYY/MM/DD
 *
 * Examples:
 *   npx tsx fetch-weekly-nudget.ts --from 2026/03/10 --to 2026/03/17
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
  nextPageToken?: string;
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

// ── CLI ──

interface CliArgs {
  from: string;
  to: string;
}

function parseArgs(): CliArgs {
  const args = process.argv.slice(2);
  let from = "";
  let to = "";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--from" && args[i + 1]) {
      from = args[++i];
    } else if (args[i] === "--to" && args[i + 1]) {
      to = args[++i];
    }
  }

  if (!from || !to) {
    console.error("Usage: npx tsx fetch-weekly-nudget.ts --from YYYY/MM/DD --to YYYY/MM/DD");
    process.exit(1);
  }

  const datePattern = /^\d{4}\/\d{2}\/\d{2}$/;
  if (!datePattern.test(from)) throw new Error(`Invalid --from date format: ${from}. Expected YYYY/MM/DD`);
  if (!datePattern.test(to)) throw new Error(`Invalid --to date format: ${to}. Expected YYYY/MM/DD`);

  return { from, to };
}

interface NewsletterJSON {
  id: string;
  subject: string;
  date: string;
  dateKST: string;
  body: string;
}

async function main() {
  const { from, to } = parseArgs();

  const query = `from:nudget.app after:${from} before:${to}`;
  const listParams = JSON.stringify({ userId: "me", q: query, maxResults: 20 });
  const listRaw = gws(`gmail users messages list --params '${listParams}'`);
  const listData: GmailListResponse = JSON.parse(listRaw);

  if (!listData.messages?.length) {
    console.log(JSON.stringify({ newsletters: [], from, to }));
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

    newsletters.push({
      id: msg.id,
      subject,
      date,
      dateKST: toKST(date),
      body,
    });
  }

  // Sort by date descending (newest first)
  newsletters.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  console.log(JSON.stringify({ newsletters, from, to }));
}

main().catch((err) => {
  console.log(JSON.stringify({ newsletters: [], from: "", to: "", error: err.message }));
  process.exit(1);
});
