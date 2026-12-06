// Puter worker. Shared index only: a 12-character key and the full sha.
// GLB bytes are not accepted. Player bag stays on Railway.

const GAMES = [
  { id: 'warlords', label: 'Grudge Warlords', url: 'https://www.spawn.co/@racalvin/grudge-warlords' },
  { id: 'links', label: 'Grudge Links', url: 'https://www.spawn.co/@survival/grudge-links/play' },
  { id: 'poker', label: 'Spawn Poker', url: 'https://www.spawn.co/@survival/spawn-poker/play' },
  { id: 'ink', label: 'Reality Ink', url: 'https://www.spawn.co/@racalvin/reality-ink/play' },
  { id: 'nemesis', label: 'Nexus Nemesis', url: 'https://www.spawn.co/@survival/nexus-nemesis-season-1/play' },
  { id: 'newgame', label: 'New Game', url: 'https://www.spawn.co/@molochdadev/game-2/play' },
  { id: 'streets', label: 'THC Da Streets', url: 'https://www.spawn.co/@survival/thc-da-streets/play' },
];

const BAKED = /value\.([0-9a-f]{64})/i;
const HOSTS = ['https://assets.grudge-studio.com/', 'https://www.spawn.co/'];
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'content-type': 'application/json',
};

function send(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

function recordFrom(input) {
  const text = String(input || '').trim();
  if (!text || text.length > 500) return null;
  const baked = text.match(BAKED);
  if (!baked && !HOSTS.some((host) => text.startsWith(host))) return null;
  if (!baked) return { pending: text };
  const sha = baked[1].toLowerCase();
  return { k: sha.slice(0, 12), sha, url: text };
}

async function hashRecord(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  const sha = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { k: sha.slice(0, 12), sha, url: text };
}

router.options('/sha', () => new Response(null, { headers: cors }));

router.get('/games', () => send({ games: GAMES, storage: 'sha12' }));

router.get('/sha/*k', async ({ request, me }) => {
  const k = new URL(request.url).pathname.split('/').pop();
  if (!/^[0-9a-f]{12}$/.test(k)) return send({ error: 'key' }, 400);
  const row = await me.puter.kv.get('launch:sha:' + k);
  return send(row || { k, missing: true });
});

router.post('/sha', async ({ request, me, user }) => {
  const body = await request.json().catch(() => null);
  let row = recordFrom(body?.url);
  if (!row) return send({ error: 'url' }, 400);
  if (row.pending) row = await hashRecord(row.pending);
  const saved = { k: row.k, sha: row.sha };
  await me.puter.kv.set('launch:sha:' + row.k, saved);
  if (user?.puter?.kv) await user.puter.kv.set('launch:sha:' + row.k, saved);
  return send(saved);
});
