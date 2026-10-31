export async function discord(env, content) {
  if (!env.DISCORD_WEBHOOK) {
    console.log('discord: no webhook secret is set');
    return false;
  }
  try {
    const res = await fetch(env.DISCORD_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: content.slice(0, 1900), allowed_mentions: { parse: [] } }),
    });
    if (!res.ok) console.log(`discord: webhook answered ${res.status}`);
    return res.ok;
  } catch (e) {
    console.log(`discord: could not post (${e.message})`);
    return false;
  }
}

const ddmmyyyy = (iso) => (iso ? iso.split('-').reverse().join('/') : 'no date');

export function newEntryMessage(entry, origin) {
  return [
    `new on cbse.gov.in (${ddmmyyyy(entry.date)}): ${entry.title}`,
    `circular: <${entry.url}>`,
    `write the explainer: <${origin}/admin/?new=${encodeURIComponent(entry.url)}>`,
  ].join('\n');
}
