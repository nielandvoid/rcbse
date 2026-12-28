import { renderMarkdown } from './markdown.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MARKDOWN_FIELDS = ['what', 'who', 'todo'];

export const TYPES = {
  announcement: '[ANN.]',
  notice: '[NOTICE]',
  update: '[UPDATE]',
  misc: '[MISC.]',
};

export const DEFAULT_SOURCE = 'https://cbse.gov.in/';
export const DEFAULT_DEADLINES_TITLE = 'Deadlines';

export const typeLabel = (type) => TYPES[type] || TYPES.notice;

const isHttp = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch (e) {
    return false;
  }
};

const isRealDate = (value) => {
  if (!ISO_DATE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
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
  if (!isRealDate(String(input.date || ''))) return { error: 'the date must look like dd/mm/yyyy' };
  if (!isHttp(input.cbseUrl)) return { error: 'the CBSE link must be an http or https address' };

  const source = text(input.source, 500) || DEFAULT_SOURCE;
  if (!isHttp(source)) return { error: 'the source must be an http or https address' };

  const type = input.type == null || input.type === '' ? 'notice' : input.type;
  if (!Object.prototype.hasOwnProperty.call(TYPES, type)) return { error: 'pick a type from the list' };

  const status = input.status === 'published' ? 'published' : 'draft';
  const fields = {};
  for (const name of MARKDOWN_FIELDS) {
    const value = String(input[name] == null ? '' : input[name]).trim();
    if (value.length > 4000) return { error: `${name} is too long (4000 characters max)` };
    fields[name] = value;
  }
  if (status === 'published' && !fields.what) return { error: 'a published notice needs a "what is this" summary' };
  if (status === 'published' && input.verified !== true) {
    return { error: 'tick "checked against the official source" before publishing' };
  }

  const deadlines = (Array.isArray(input.deadlines) ? input.deadlines : [])
    .slice(0, 8)
    .map((d) => ({ label: text(d && d.label, 40), date: text(d && d.date, 40) }))
    .filter((d) => d.label && d.date);
  const deadlinesTitle = text(input.deadlinesTitle, 30);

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
      type,
      title,
      date: input.date,
      cbseUrl: input.cbseUrl,
      source,
      ...fields,
      deadlinesTitle,
      deadlines,
      links,
      verified: input.verified === true,
      status,
      updated: new Date().toISOString(),
      html: Object.fromEntries(MARKDOWN_FIELDS.map((name) => [name, renderMarkdown(fields[name])])),
    },
  };
}

export const publicView = ({ id, type, title, date, cbseUrl, source, what, who, todo, deadlinesTitle, deadlines, links, updated, html }) => ({
  id,
  type: type || 'notice',
  label: typeLabel(type),
  title,
  date,
  cbseUrl,
  source: source || DEFAULT_SOURCE,
  what,
  who: who || '',
  todo: todo || '',
  deadlinesTitle: deadlinesTitle || DEFAULT_DEADLINES_TITLE,
  deadlines,
  links,
  updated,
  html,
});

export const byNewest = (a, b) => (b.date + b.updated).localeCompare(a.date + a.updated);
