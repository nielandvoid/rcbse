const COOKIE = 'rcbse_admin';
const SESSION_MS = 12 * 3600 * 1000;
const MAX_FAILURES = 8;
const encoder = new TextEncoder();

const b64url = (buffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, encoder.encode(data)));
}

async function safeEqual(a, b) {
  const [x, y] = await Promise.all([a, b].map((v) => crypto.subtle.digest('SHA-256', encoder.encode(String(v)))));
  const bx = new Uint8Array(x);
  const by = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < bx.length; i++) diff |= bx[i] ^ by[i];
  return diff === 0;
}

export async function makeSession(password, now = Date.now()) {
  const expires = now + SESSION_MS;
  return `${expires}.${await hmac(password, `admin.${expires}`)}`;
}

export async function verifySession(request, env, now = Date.now()) {
  if (env.DEV === '1') return { user: 'dev' };
  if (!env.ADMIN_PASSWORD) return null;

  const match = /(?:^|;\s*)rcbse_admin=([^;]+)/.exec(request.headers.get('Cookie') || '');
  if (!match) return null;

  const [expires, signature] = match[1].split('.');
  if (!signature || !(Number(expires) > now)) return null;
  return (await safeEqual(signature, await hmac(env.ADMIN_PASSWORD, `admin.${expires}`))) ? { user: 'admin' } : null;
}

const reply = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });

const cookieHeader = (value, maxAge, secure) =>
  `${COOKIE}=${value}; Max-Age=${maxAge}; Path=/api/admin; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;

export async function login(request, env, url) {
  if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 16) {
    return reply({ error: 'the admin password is not set up yet' }, 503);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = `login:${ip}`;
  const failures = Number(await env.NOTICES.get(key)) || 0;
  if (failures >= MAX_FAILURES) return reply({ error: 'too many wrong tries, wait an hour' }, 429);

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return reply({ error: 'that was not valid json' }, 400);
  }

  if (!(await safeEqual(String(body.password || ''), env.ADMIN_PASSWORD))) {
    await env.NOTICES.put(key, String(failures + 1), { expirationTtl: 3600 });
    return reply({ error: 'wrong password' }, 401);
  }

  await env.NOTICES.delete(key);
  const secure = url.protocol === 'https:';
  return reply({ ok: true }, 200, { 'Set-Cookie': cookieHeader(await makeSession(env.ADMIN_PASSWORD), SESSION_MS / 1000, secure) });
}

export function logout(url) {
  return reply({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', 0, url.protocol === 'https:') });
}
