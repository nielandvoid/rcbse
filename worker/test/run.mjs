import { readFileSync } from 'node:fs';
import { parseLatest } from '../src/scrape.js';
import { renderMarkdown } from '../src/markdown.js';
import { buildNotice } from '../src/notices.js';
import { makeSession, verifySession } from '../src/auth.js';

let failed = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + detail}`);
  if (!ok) failed++;
};

const html = new TextDecoder('utf-8').decode(readFileSync(new URL('./cbse-sample.html', import.meta.url)));
const entries = parseLatest(html);
check('parses entries', entries.length >= 3, `got ${entries.length}`);
check('urls are absolute', entries.every((e) => /^https?:\/\//.test(e.url)));
check('dates are iso', entries.every((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date)), JSON.stringify(entries.filter((e) => !/^\d{4}/.test(e.date))));
check('no stray replacement chars', entries.every((e) => !e.title.includes('�')));
check('no trailing file sizes', entries.every((e) => !/\(\d[\d.,]*\s*(KB|MB)\)\s*$/i.test(e.title)));
check('commented-out items are skipped', entries.every((e) => !/Admit Card Tier 2/.test(e.title)));
console.log(entries.slice(0, 4));

check('empty page gives no entries', parseLatest('<html></html>').length === 0);

const md = renderMarkdown('hi **b** <script>alert(1)</script> [a](https://x.com) [b](javascript:alert(1)) ![i](http://i)');
check('markdown keeps bold', md.includes('<strong>b</strong>'));
check('markdown escapes raw html', !md.includes('<script>'));
check('markdown drops javascript links', !md.includes('javascript:'));
check('markdown drops images', !md.includes('<img'));
check('markdown links open safely', md.includes('rel="noopener noreferrer"'));

const base = { title: 'Test', date: '2026-10-30', cbseUrl: 'https://www.cbse.gov.in/x.pdf', what: 'a', status: 'published', verified: true };
check('valid notice builds', !!buildNotice(base, []).notice);
check('publish needs verified', !!buildNotice({ ...base, verified: false }, []).error);
check('bad date rejected', !!buildNotice({ ...base, date: '30/10/2026' }, []).error);
check('bad link rejected', !!buildNotice({ ...base, cbseUrl: 'javascript:1' }, []).error);
check('slug collisions get suffix', buildNotice(base, [{ id: 'test' }]).notice.id === 'test-2');
check('bad extra link rejected', !!buildNotice({ ...base, links: [{ label: 'x', url: 'nope' }] }, []).error);

const pw = 'a-long-test-password-123';
const req = (cookie) => new Request('https://rcbse.com/api/admin/state', { headers: cookie ? { Cookie: `rcbse_admin=${cookie}` } : {} });
const good = await makeSession(pw);
check('valid session accepted', !!(await verifySession(req(good), { ADMIN_PASSWORD: pw })));
check('no cookie rejected', (await verifySession(req(null), { ADMIN_PASSWORD: pw })) === null);
check('tampered cookie rejected', (await verifySession(req(good.slice(0, -2) + 'xx'), { ADMIN_PASSWORD: pw })) === null);
check('changed expiry rejected', (await verifySession(req(`${Number(good.split('.')[0]) + 99999}.${good.split('.')[1]}`), { ADMIN_PASSWORD: pw })) === null);
check('expired session rejected', (await verifySession(req(await makeSession(pw, Date.now() - 13 * 3600 * 1000)), { ADMIN_PASSWORD: pw })) === null);
check('other password rejected', (await verifySession(req(good), { ADMIN_PASSWORD: 'another-long-password-456' })) === null);
check('no password set rejects everything', (await verifySession(req(good), {})) === null);

process.exit(failed ? 1 : 0);
