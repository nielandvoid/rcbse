import { fetchLatest } from './scrape.js';
import { verifySession, login, logout } from './auth.js';
import { discord, newEntryMessage, publishedMessage, announcementMessages, isRoleId } from './alert.js';
import { buildNotice, publicView, byNewest } from './notices.js';
import { FEED_CRON, FEED_SOURCES, readFeed, refreshFeed } from './feeds.js';

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', ...headers },
  });

const read = async (env, key, fallback) => (await env.NOTICES.get(key, 'json')) ?? fallback;
const write = (env, key, value) => env.NOTICES.put(key, JSON.stringify(value));

async function alertOnce(env, kind, message) {
  const key = `alert:${kind}`;
  const last = await env.NOTICES.get(key);
  if (last && Date.now() - Number(last) < 86_400_000) return;
  await env.NOTICES.put(key, String(Date.now()));
  await discord(env, message);
}

export async function checkCbse(env) {
  let entries;
  try {
    entries = await fetchLatest();
  } catch (e) {
    await alertOnce(env, 'fetch', `could not read cbse.gov.in: ${e.message}`);
    return { error: e.message };
  }
  if (!entries.length) {
    await alertOnce(env, 'zero', 'found no entries on cbse.gov.in. the page layout may have changed, so the checker needs a look.');
    return { entries: 0 };
  }

  const seen = await read(env, 'seen', null);
  const now = new Date().toISOString();
  if (seen === null) {
    await write(env, 'seen', entries.map((e) => ({ ...e, firstSeen: now })));
    await discord(env, `cbse check is working. saved the ${entries.length} entries currently listed, and you'll be alerted about new ones.`);
    return { seeded: entries.length };
  }

  const known = new Set(seen.map((s) => s.url));
  const fresh = entries.filter((e) => !known.has(e.url));
  if (!fresh.length) return { fresh: 0 };

  await write(env, 'seen', [...fresh.map((e) => ({ ...e, firstSeen: now })), ...seen].slice(0, 300));
  for (const entry of fresh.slice(0, 5)) await discord(env, newEntryMessage(entry, env.SITE_ORIGIN));
  if (fresh.length > 5) await discord(env, `and ${fresh.length - 5} more new entries. see ${env.SITE_ORIGIN}/admin/`);
  return { fresh: fresh.length };
}

async function admin(request, env, url) {
  if (request.method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (!origin || new URL(origin).host !== url.host) return json({ error: 'bad origin' }, 403);
  }

  if (request.method === 'POST' && url.pathname === '/api/admin/login') return login(request, env, url);

  const user = await verifySession(request, env);
  if (!user) return json({ error: 'forbidden' }, 403);

  if (request.method === 'POST' && url.pathname === '/api/admin/logout') return logout(url);

  const notices = await read(env, 'notices', []);
  const route = `${request.method} ${url.pathname}`;

  if (route === 'GET /api/admin/state') {
    const seen = await read(env, 'seen', []);
    const covered = new Set(notices.map((n) => n.cbseUrl));
    return json({
      user: user.user,
      pending: seen.filter((s) => !covered.has(s.url)).slice(0, 30),
      notices: notices.sort(byNewest),
    });
  }

  if (route === 'POST /api/admin/notice') {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return json({ error: 'that was not valid json' }, 400);
    }
    const previous = notices.find((n) => n.id === body.id);
    const others = notices.filter((n) => n.id !== body.id);
    const { notice, error } = buildNotice(body, others);
    if (error) return json({ error }, 400);
    if (previous && previous.announcedAt) notice.announcedAt = previous.announcedAt;
    await write(env, 'notices', [notice, ...others]);

    let alert = 'none';
    if (notice.status === 'published') {
      const kind = previous && previous.status === 'published' ? 'entry updated' : 'new entry published';
      alert = env.DISCORD_WEBHOOK ? ((await discord(env, publishedMessage(notice, kind, env.SITE_ORIGIN))) ? 'sent' : 'failed') : 'skipped';
    }
    return json({ notice, alert });
  }

  if (route === 'POST /api/admin/announce') {
    let body;
    try {
      body = await request.json();
    } catch (e) {
      return json({ error: 'that was not valid json' }, 400);
    }
    const target = notices.find((n) => n.id === body.id);
    if (!target || target.status !== 'published') return json({ error: 'publish the notice first' }, 400);
    if (!env.DISCORD_PUBLIC_WEBHOOK) return json({ error: 'the r/CBSE Discord webhook is not set up yet' }, 503);
    if (target.announcedAt && body.again !== true) {
      return json({ error: 'already posted', announcedAt: target.announcedAt }, 409);
    }

    const ping = body.ping === true && isRoleId(env.ANNOUNCE_ROLE_ID);
    const messages = announcementMessages(target, env.ANNOUNCE_ROLE_ID, ping);
    for (let i = 0; i < messages.length; i++) {
      const ok = await discord(env, messages[i], {
        webhook: env.DISCORD_PUBLIC_WEBHOOK,
        username: 'r/CBSE',
        avatar: `${env.SITE_ORIGIN}/assets/64x64.png`,
        roles: ping ? [env.ANNOUNCE_ROLE_ID] : undefined,
      });
      if (!ok) return json({ error: `discord rejected message ${i + 1} of ${messages.length}` }, 502);
    }

    target.announcedAt = new Date().toISOString();
    await write(env, 'notices', notices);
    return json({ ok: true, messages: messages.length, pinged: ping, announcedAt: target.announcedAt });
  }

  if (route === 'DELETE /api/admin/notice') {
    const id = url.searchParams.get('id');
    await write(env, 'notices', notices.filter((n) => n.id !== id));
    return json({ ok: true });
  }

  return json({ error: 'not found' }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const source = url.pathname.match(/^\/api\/([^/]+)$/)?.[1];
    if (FEED_SOURCES.includes(source)) {
      const headers = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };
      if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405, { ...headers, Allow: 'GET' });
      const snapshot = await readFeed(env, source);
      if (!snapshot) return json({ error: 'feed unavailable' }, 503, { ...headers, 'Cache-Control': 'no-store', 'Retry-After': '60' });
      return json(snapshot, 200, { ...headers, 'Cache-Control': 'public, max-age=60' });
    }

    if (url.pathname === '/api/notices' && request.method === 'GET') {
      const notices = (await read(env, 'notices', [])).filter((n) => n.status === 'published');
      return json(notices.sort(byNewest).map(publicView), 200, { 'Cache-Control': 'public, max-age=60' });
    }

    if (url.pathname.startsWith('/api/admin/')) return admin(request, env, url);

    return json({ error: 'not found' }, 404);
  },

  async scheduled(event, env, ctx) {
    if (event.cron === FEED_CRON) {
      for (const source of FEED_SOURCES) {
        ctx.waitUntil(refreshFeed(env, source)
          .then((result) => console.log(`${source} feed: ${JSON.stringify(result)}`))
          .catch((err) => console.error(`${source} refresh failed: ${err.message}`)));
      }
      return;
    }
    ctx.waitUntil(checkCbse(env).then((result) => console.log(`cbse check: ${JSON.stringify(result)}`)));
  },
};
