import { readFileSync } from 'node:fs';
import { parseLatest } from '../src/scrape.js';
import { renderMarkdown } from '../src/markdown.js';
import { buildNotice, publicView, typeLabel } from '../src/notices.js';
import { makeSession, verifySession } from '../src/auth.js';
import { prettyDate, publishedMessage, announcementText, announcementMessages, splitMessage, isRoleId } from '../src/alert.js';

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
check('impossible date rejected', !!buildNotice({ ...base, date: '2026-02-30' }, []).error);
check('bad link rejected', !!buildNotice({ ...base, cbseUrl: 'javascript:1' }, []).error);
check('slug collisions get suffix', buildNotice(base, [{ id: 'test' }]).notice.id === 'test-2');
check('bad extra link rejected', !!buildNotice({ ...base, links: [{ label: 'x', url: 'nope' }] }, []).error);

check('type defaults to notice', buildNotice(base, []).notice.type === 'notice');
check('type labels', typeLabel('announcement') === '[ANN.]' && typeLabel('notice') === '[NOTICE]' && typeLabel('update') === '[UPDATE]' && typeLabel('misc') === '[MISC.]');
check('unknown type rejected', !!buildNotice({ ...base, type: 'bogus' }, []).error);
check('public view carries the label', publicView(buildNotice({ ...base, type: 'update' }, []).notice).label === '[UPDATE]');
check('public view carries the raw markdown for copying', publicView(buildNotice({ ...base, what: '**a**' }, []).notice).what === '**a**');
check('public view hides internal fields', !('verified' in publicView(buildNotice(base, []).notice)) && !('status' in publicView(buildNotice(base, []).notice)));
check('pretty date', prettyDate('2026-10-07') === '07/10/2026' && prettyDate('') === 'no date');
const msg = publishedMessage({ id: 'x-1', type: 'announcement', title: 'T', date: '2026-10-07' }, 'new entry published', 'https://rcbse.com');
check('published message layout', msg === ['new entry published', 'title: [ANN.] T', 'date: 07/10/2026', 'notice: <https://rcbse.com/noticeboard/#x-1>', 'edit: <https://rcbse.com/admin/?edit=x-1>'].join('\n'), msg);

const sample = buildNotice({ ...base, type: 'announcement', title: 'e-Integrity Pledge', what: 'Intro **bold**.', who: 'Anyone.', todo: '1. One\n2. Two', deadlines: [{ label: 'deadline', date: '23/10/2026' }], links: [{ label: 'explainer', url: 'https://discord.com/x' }] }, []).notice;
const text = announcementText(sample);
check('announcement layout', text === ['[ANN.] e-Integrity Pledge', '', 'Intro **bold**.', '', 'Applicable to:', '> Anyone.', '', 'What to do:', '> 1. One', '> 2. Two', '', 'Deadlines:', '> deadline / 23/10/2026', '', 'Link to the official notice:', '> <https://www.cbse.gov.in/x.pdf>', '', 'Explainer:', '> <https://discord.com/x>', 'source: <https://cbse.gov.in/>'].join('\n'), text);
check('deadlines heading defaults', publicView(sample).deadlinesTitle === 'Deadlines');
const renamed = buildNotice({ ...base, what: 'x', deadlinesTitle: 'Practical dates', deadlines: [{ label: 'regular', date: '01/01/2027' }] }, []).notice;
check('custom deadlines heading is kept', publicView(renamed).deadlinesTitle === 'Practical dates');
check('custom deadlines heading in discord text', announcementText(renamed).includes('Practical dates:\n> regular / 01/01/2027'));
check('source defaults to cbse.gov.in', buildNotice(base, []).notice.source === 'https://cbse.gov.in/');
check('custom source is kept', buildNotice({ ...base, source: 'https://cbseacademic.nic.in/' }, []).notice.source === 'https://cbseacademic.nic.in/');
check('bad source rejected', !!buildNotice({ ...base, source: 'nope' }, []).error);
check('public view carries the source', publicView(buildNotice(base, []).notice).source === 'https://cbse.gov.in/');
check('role id check', isRoleId('1123120163991060691') && !isRoleId('') && !isRoleId('abc') && !isRoleId('<@&123>'));
check('ping sits after the title', announcementMessages(sample, '1123120163991060691', true)[0].startsWith('[ANN.] e-Integrity Pledge | <@&1123120163991060691>\n\nIntro'));
check('copy text has no ping', !announcementText(sample).includes('<@&'));
check('no ping without a role id', announcementMessages(sample, '', true)[0].startsWith('[ANN.]'));
check('no ping when switched off', announcementMessages(sample, '1123120163991060691', false)[0].startsWith('[ANN.]'));
const longText = Array.from({ length: 12 }, (_, i) => `paragraph ${i} ` + 'x'.repeat(300)).join('\n\n');
const pieces = splitMessage(longText);
check('long text splits under the limit', pieces.length > 1 && pieces.every((m) => m.length <= 1900), pieces.map((m) => m.length).join(','));
check('split keeps all text', pieces.join('\n\n') === longText);
const huge = 'y'.repeat(5000);
check('one huge block is chopped', splitMessage(huge).every((m) => m.length <= 1900) && splitMessage(huge).join('') === huge);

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
