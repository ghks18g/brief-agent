import type { NudgetNewsletter } from '../../briefing/interfaces/nudget.interfaces';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildBulletList(items: string[]): string {
  return items.map((item) => `  \u2022 ${escapeHtml(item)}`).join('\n');
}

export function buildLatestMessage(data: { newsletters: NudgetNewsletter[] }): string {
  if (!data.newsletters.length) {
    return '<b>nudget.app \ub274\uc2a4\ub808\ud130\ub97c \ucc3e\uc744 \uc218 \uc5c6\uc2b5\ub2c8\ub2e4.</b>';
  }

  const parts: string[] = [];

  for (const nl of data.newsletters) {
    const lines: string[] = [];
    lines.push('<b>\ud83d\udcf0 NUDGET \ub274\uc2a4\ub808\ud130</b>');
    lines.push(`<b>${escapeHtml(nl.subject)}</b>`);
    lines.push('');
    lines.push(`\ud83d\udd50 <b>\uc218\uc2e0\uc77c:</b> ${escapeHtml(nl.dateKST)}`);
    lines.push('');

    if (nl.body) {
      const bodyPreview = nl.body.length > 3500
        ? nl.body.substring(0, 3500) + '...'
        : nl.body;
      lines.push(escapeHtml(bodyPreview));
    }

    parts.push(lines.join('\n'));
  }

  return parts.join('\n\n━━━━━━━━━━━━━━━━\n\n');
}

export function buildWeeklyMessage(data: {
  newsletters: NudgetNewsletter[];
  from: string;
  to: string;
}): string {
  if (!data.newsletters.length) {
    return `<b>\ud574\ub2f9 \uae30\uac04(${escapeHtml(data.from)} ~ ${escapeHtml(data.to)})\uc5d0 nudget.app \ub274\uc2a4\ub808\ud130\uac00 \uc5c6\uc2b5\ub2c8\ub2e4.</b>`;
  }

  const lines: string[] = [];
  lines.push(`<b>\ud83d\udcca \uc8fc\uac04 NUDGET \uc694\uc57d</b>`);
  lines.push(`\ud83d\udcc5 ${escapeHtml(data.from)} ~ ${escapeHtml(data.to)}`);
  lines.push(`\ud83d\udce8 \ucd1d ${data.newsletters.length}\uac74\uc758 \ub274\uc2a4\ub808\ud130`);
  lines.push('');

  for (const nl of data.newsletters) {
    lines.push(`<b>\u25b8 ${escapeHtml(nl.subject)}</b>`);
    lines.push(`  \ud83d\udd50 ${escapeHtml(nl.dateKST)}`);

    if (nl.body) {
      const preview = nl.body.length > 500
        ? nl.body.substring(0, 500) + '...'
        : nl.body;
      lines.push(`  ${escapeHtml(preview)}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function splitMessage(text: string, maxLength = 4096): string[] {
  if (text.length <= maxLength) {
    return [text];
  }

  const messages: string[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    if (remaining.length <= maxLength) {
      messages.push(remaining);
      break;
    }

    let splitIndex = remaining.lastIndexOf('\n', maxLength);
    if (splitIndex === -1 || splitIndex < maxLength * 0.3) {
      splitIndex = maxLength;
    }

    messages.push(remaining.substring(0, splitIndex));
    remaining = remaining.substring(splitIndex).trimStart();
  }

  return messages;
}
