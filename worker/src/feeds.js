import { fetchJeeLatest, fetchLatest, fetchNtaLatest, CBSE_SRC, JEE_SRC, NTA_SRC } from './scrape.js';

export const FEED_CRON = '*/10 * * * *';
const feeds = {
  cbse: { url: CBSE_SRC, read: () => fetchLatest(fetch, 50) },
  nta: { url: NTA_SRC, read: () => fetchNtaLatest() },
  jeemain: { url: JEE_SRC, read: () => fetchJeeLatest() },
};
export const FEED_SOURCES = Object.keys(feeds);
const snapshotKey = (source) => `${source}:latest:v1`;
const STALE_MS = 30 * 60_000;
const encoder = new TextEncoder();

const digest = async (value) => {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
  return Array.from(bytes.slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

export async function refreshFeed(env, source) {
  const feed = feeds[source];
  const entries = await feed.read();
  if (!entries.length) throw new Error('no notices found');

  const key = snapshotKey(source);
  const previous = await env.NOTICES.get(key, 'json');
  const known = new Map((previous?.items ?? []).map((item) => [item.id, item]));
  const urls = new Set();
  const unique = [];
  for (const entry of entries) {
    const document = new URL(entry.url);
    if (document.username || document.password) continue;
    document.hash = '';
    if (urls.has(document.href)) continue;
    urls.add(document.href);
    unique.push({ ...entry, url: document.href });
  }
  if (!unique.length) throw new Error('no notice links');

  const fetchedAt = new Date().toISOString();
  const items = await Promise.all(unique.map(async ({ title, date, url }) => {
    const [id, revision] = await Promise.all([digest(url), digest(JSON.stringify([title, date, url]))]);
    const prior = known.get(id);
    return {
      id,
      revision,
      title,
      date: date || null,
      url,
      type: /\.pdf$/i.test(new URL(url).pathname) ? 'pdf' : 'page',
      updatedAt: prior?.revision === revision ? prior.updatedAt : fetchedAt,
    };
  }));

  const snapshot = { source: feed.url, fetchedAt, items };
  await env.NOTICES.put(key, JSON.stringify(snapshot));
  return {
    total: items.length,
    added: items.filter((item) => !known.has(item.id)).length,
    revised: items.filter((item) => known.has(item.id) && known.get(item.id).revision !== item.revision).length,
  };
}

export async function readFeed(env, source) {
  const snapshot = await env.NOTICES.get(snapshotKey(source), 'json');
  if (!snapshot) return null;
  return { ...snapshot, stale: Date.now() - Date.parse(snapshot.fetchedAt) > STALE_MS };
}
