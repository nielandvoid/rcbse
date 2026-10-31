import { renderMarkdown } from './markdown.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MARKDOWN_FIELDS = ['what', 'who', 'todo'];

const isHttp = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch (e) {
    return false;
  }
};

const text = (value, max) => String(value == null ? '' : value).trim().slice(0, max);

export const slugify = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export function buildNotice(input, existing) {
  const title = text(input.title, 100);
  if (!title) return { error: 'title is required' };
  if (!ISO_DATE.test(String(input.date || ''))) return { error: 'date must look like 2026-10-30' };
  if (!isHttp(input.cbseUrl)) return { error: 'the CBSE link must be an http or https address' };

  const status = input.status === 'published' ? 'published' : 'draft';
  const fields = {};
  for (const name of MARKDOWN_FIELDS) {
    const value = String(input[name] == null ? '' : input[name]).trim();
    if (value.length > 4000) return { error: `${name} is too long (4000 characters max)` };
    fields[name] = value;
  }
  if (status === 'published' && !fields.what) return { error: 'a published notice needs a "what is this" summary' };
  if (status === 'published' && input.verified !== true) {
    return { error: 'tick "checked against the circular" before publishing' };
  }

  const deadlines = (Array.isArray(input.deadlines) ? input.deadlines : [])
    .slice(0, 8)
    .map((d) => ({ label: text(d && d.label, 40), date: text(d && d.date, 40) }))
    .filter((d) => d.label && d.date);

  const links = [];
  for (const l of (Array.isArray(input.links) ? input.links : []).slice(0, 8)) {
    const label = text(l && l.label, 30);
    const url = text(l && l.url, 500);
    if (!label && !url) continue;
    if (!label || !isHttp(url)) return { error: 'every extra link needs a label and an http or https address' };
    links.push({ label, url });
  }

  let id = text(input.id, 80);
  if (id && !SLUG.test(id)) return { error: 'the page address may only use lowercase letters, numbers and dashes' };
  if (!id) {
    const base = slugify(title) || 'notice';
    id = base;
    for (let n = 2; existing.some((x) => x.id === id); n++) id = `${base}-${n}`;
  }

  return {
    notice: {
      id,
      title,
      date: input.date,
      cbseUrl: input.cbseUrl,
      ...fields,
      deadlines,
      links,
      verified: input.verified === true,
      status,
      updated: new Date().toISOString(),
      html: Object.fromEntries(MARKDOWN_FIELDS.map((name) => [name, renderMarkdown(fields[name])])),
    },
  };
}

export const publicView = ({ id, title, date, cbseUrl, deadlines, links, updated, html }) => ({
  id,
  title,
  date,
  cbseUrl,
  deadlines,
  links,
  updated,
  html,
});

export const byNewest = (a, b) => (b.date + b.updated).localeCompare(a.date + a.updated);
