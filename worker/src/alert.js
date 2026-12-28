import { typeLabel, DEFAULT_SOURCE, DEFAULT_DEADLINES_TITLE } from './notices.js';

const MESSAGE_LIMIT = 1900;

export async function discord(env, content, options = {}) {
  const webhook = options.webhook || env.DISCORD_WEBHOOK;
  if (!webhook) {
    console.log('discord: no webhook secret is set');
    return false;
  }

  const payload = {
    content: content.slice(0, 2000),
    allowed_mentions: { parse: [], ...(options.roles ? { roles: options.roles } : {}) },
  };
  if (options.username) payload.username = options.username;
  if (options.avatar) payload.avatar_url = options.avatar;

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) console.log(`discord: webhook answered ${res.status}`);
    return res.ok;
  } catch (e) {
    console.log(`discord: could not post (${e.message})`);
    return false;
  }
}

export const prettyDate = (iso) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.split('-').reverse().join('/') : 'no date';

export function newEntryMessage(entry, origin) {
  return [
    `new on cbse.gov.in (${prettyDate(entry.date)}): ${entry.title}`,
    `circular: <${entry.url}>`,
    `write the explainer: <${origin}/admin/?new=${encodeURIComponent(entry.url)}>`,
  ].join('\n');
}

export function publishedMessage(notice, kind, origin) {
  return [
    kind,
    `title: ${typeLabel(notice.type)} ${notice.title}`,
    `date: ${prettyDate(notice.date)}`,
    `notice: <${origin}/noticeboard/#${notice.id}>`,
    `edit: <${origin}/admin/?edit=${encodeURIComponent(notice.id)}>`,
  ].join('\n');
}

const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

const quote = (text) =>
  text
    .split('\n')
    .map((line) => `> ${line}`.trimEnd())
    .join('\n');

export function announcementText(notice, roleId = '') {
  const ping = isRoleId(roleId) ? ` | <@&${roleId}>` : '';
  const parts = [`${typeLabel(notice.type)} ${notice.title}${ping}`, '', notice.what.trim()];
  if (notice.who) parts.push('', 'Applicable to:', quote(notice.who.trim()));
  if (notice.todo) parts.push('', 'What to do:', quote(notice.todo.trim()));
  if (notice.deadlines.length) {
    parts.push('', `${notice.deadlinesTitle || DEFAULT_DEADLINES_TITLE}:`, quote(notice.deadlines.map((d) => `${d.label} / ${d.date}`).join('\n')));
  }
  parts.push('', 'Link to the official notice:', quote(`<${notice.cbseUrl}>`));
  notice.links.forEach((l) => parts.push('', `${capitalise(l.label)}:`, quote(`<${l.url}>`)));
  parts.push(`source: <${notice.source || DEFAULT_SOURCE}>`);
  return parts.join('\n');
}

export function splitMessage(text, limit = MESSAGE_LIMIT) {
  const pieces = [];
  for (const block of text.split('\n\n')) {
    if (block.length <= limit) {
      pieces.push(block);
      continue;
    }
    let current = '';
    for (const line of block.split('\n')) {
      for (let start = 0; start < line.length || start === 0; start += limit) {
        const part = line.slice(start, start + limit);
        if (current && current.length + part.length + 1 > limit) {
          pieces.push(current);
          current = part;
        } else {
          current = current ? `${current}\n${part}` : part;
        }
      }
    }
    if (current) pieces.push(current);
  }

  const messages = [];
  let current = '';
  for (const piece of pieces) {
    if (current && current.length + piece.length + 2 > limit) {
      messages.push(current);
      current = piece;
    } else {
      current = current ? `${current}\n\n${piece}` : piece;
    }
  }
  if (current) messages.push(current);
  return messages;
}

export const isRoleId = (value) => /^\d{5,25}$/.test(String(value || ''));

export function announcementMessages(notice, roleId, ping) {
  return splitMessage(announcementText(notice, ping ? roleId : ''));
}
