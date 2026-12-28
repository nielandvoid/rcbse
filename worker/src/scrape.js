const BASE = 'https://www.cbse.gov.in/cbsenew/';
export const CBSE_SRC = 'https://www.cbse.gov.in/cbsenew/cbse.html';
export const NTA_SRC = 'https://nta.ac.in/NoticeBoardArchive';
const MAX_HTML_BYTES = 4_000_000;
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };

const decode = (s) => s.replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => ENTITIES[m]);
const plain = (html) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/�/g, '-').replace(/\s+/g, ' ').trim();

export function parseLatest(html, base = BASE, limit = 15) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const heading = clean.match(/<h([1-6])\b[^>]*>\s*Latest\s*@\s*CBSE\s*<\/h\1>/i);
  if (!heading) return [];
  const section = clean.slice(heading.index + heading[0].length);
  const list = section.match(/^\s*(?:<\/div>\s*)*<ul\b[^>]*>([\s\S]*?)<\/ul>/i);
  if (!list) return [];

  const entries = [];
  for (const li of list[1].split(/<li\b[^>]*>/i).slice(1)) {
    const link = li.match(/<a\s[^>]*href\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;

    let url;
    try {
      url = new URL(link[1].trim(), base);
    } catch (e) {
      continue;
    }
    if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) continue;

    const rawTitle = plain(link[2]);
    const trailing = plain(li.slice(link.index + link[0].length).split('</li>', 1)[0]);
    const inside = rawTitle.match(/(?:\([\d.,]+\s*(?:KB|MB|GB)\)|\bclick here)\s+(\d{2})\/(\d{2})\/(\d{4})$/i);
    const date = inside ?? trailing.match(/^(\d{2})\/(\d{2})\/(\d{4})\b/);
    const title = (inside ? rawTitle.replace(/\s+\d{2}\/\d{2}\/\d{4}$/, '') : rawTitle)
      .replace(/\s*\([\d.,]+\s*(?:KB|MB|GB)\)\s*$/i, '')
      .trim();
    if (!title) continue;

    entries.push({ url: url.href, title, date: date ? `${date[3]}-${date[2]}-${date[1]}` : '' });
    if (entries.length >= limit) break;
  }
  return entries;
}

const fetchListing = async (source, fetchFn) => {
  const { hostname } = new URL(source);
  const res = await fetchFn(source, {
    headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0' },
    redirect: 'error',
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error(`${hostname}: HTTP ${res.status}`);
  if (!res.body || !/^text\/html\b/i.test(res.headers.get('content-type') ?? '')) {
    throw new Error(`${hostname}: expected HTML`);
  }
  const decoder = new TextDecoder('utf-8');
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.byteLength;
    if (size > MAX_HTML_BYTES) throw new Error(`${hostname}: page exceeds 4 MB`);
    chunks.push(decoder.decode(chunk, { stream: true }));
  }
  return chunks.join('') + decoder.decode();
};

export async function fetchLatest(fetchFn = fetch, limit = 15) {
  return parseLatest(await fetchListing(CBSE_SRC, fetchFn), BASE, limit);
}

export function parseNtaLatest(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const table = clean.match(/<table\b[^>]*\bid\s*=\s*["']tbl["'][^>]*>([\s\S]*?)<\/table>/i);
  if (!table) return [];
  const entries = [];
  for (const row of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const subject = row[1].match(/<content\b[^>]*>([\s\S]*?)<\/content>/i);
    const link = row[1].match(/<a\b[^>]*\bhref\s*=\s*["'](\/Download\/Notice\/[^"'<>]+?\.pdf)["']/i);
    if (!subject || !link) continue;
    const title = plain(subject[1]);
    const url = new URL(link[1], NTA_SRC);
    if (!title || !url.pathname.startsWith('/Download/Notice/')) continue;
    entries.push({ title, url: url.href, date: null });
    if (entries.length === 50) break;
  }
  return entries;
}

export async function fetchNtaLatest(fetchFn = fetch) {
  return parseNtaLatest(await fetchListing(NTA_SRC, fetchFn));
}
