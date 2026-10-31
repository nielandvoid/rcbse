const BASE = 'https://www.cbse.gov.in/cbsenew/';
const SOURCE = 'https://www.cbse.gov.in/cbsenew/cbse.html';
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ' };

const decode = (s) => s.replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp);/g, (m) => ENTITIES[m]);
const plain = (html) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/�/g, '-').replace(/\s+/g, ' ').trim();

export function parseLatest(html, base = BASE) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const heading = clean.indexOf('Latest @ CBSE');
  if (heading === -1) return [];
  const start = clean.indexOf('<ul', heading);
  if (start === -1) return [];
  const end = clean.indexOf('</ul>', start);
  const block = clean.slice(start, end === -1 ? undefined : end);

  const entries = [];
  for (const li of block.split(/<li\b[^>]*>/i).slice(1)) {
    const link = li.match(/<a\s[^>]*href\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;

    let url;
    try {
      url = new URL(link[1].trim(), base);
    } catch (e) {
      continue;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;

    const date = plain(li).match(/(\d{2})\/(\d{2})\/(\d{4})/);
    const title = plain(link[2])
      .replace(/\s*\d{2}\/\d{2}\/\d{4}\s*$/, '')
      .replace(/\s*\([\d.,]+\s*(?:KB|MB|GB)\)\s*$/i, '')
      .trim();
    if (!title) continue;

    entries.push({ url: url.href, title, date: date ? `${date[3]}-${date[2]}-${date[1]}` : '' });
    if (entries.length >= 15) break;
  }
  return entries;
}

export async function fetchLatest(fetchFn = fetch) {
  const res = await fetchFn(SOURCE, { headers: { 'User-Agent': 'rcbse-parser/1.0 (+https://rcbse.com)' } });
  if (!res.ok) throw new Error(`cbse.gov.in answered ${res.status}`);
  const html = new TextDecoder('utf-8').decode(await res.arrayBuffer());
  return parseLatest(html);
}
