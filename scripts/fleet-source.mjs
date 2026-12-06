// NPC metres are AGGRO_CONFIG and the telegraph floors. A source line records them. It does not write GrudgeBuilder.

export const NPC_LAW = {
  brain: 'grudge-ai-brains',
  detectionM: 25,
  aggroM: 15,
  assistM: 30,
  leashM: 50,
  losS: 8,
  meleeTelegraphS: 0.35,
  spellTelegraphS: 1.6,
};

const LEGION = 'https://ai.grudge-studio.com';
const OLLAMA = 'http://127.0.0.1:11434/api/chat';
const MODEL = 'grudge-dev';

const clean = (text, max) => String(text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

export function classify(text) {
  const raw = clean(text, 400);
  if (!raw || raw.includes('sak_') || raw.includes('sbk_')) return null;
  const marked = /^(agent|npc|npcs|game|games)\s*:\s*(\S[\s\S]*)$/i.exec(raw);
  if (!marked) return { kind: 'talk', text: raw };
  const word = marked[1].toLowerCase();
  const system = word.startsWith('npc') ? 'npc' : word.startsWith('game') ? 'games' : 'agent';
  return { kind: 'update', system, text: clean(marked[2], 240) };
}

async function readJson(fetchFn, href, ms) {
  const response = await fetchFn(href, { signal: AbortSignal.timeout(ms) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export function createFleetSource({ fetchImpl, now } = {}) {
  const fetchFn = fetchImpl || globalThis.fetch;
  const clock = now || (() => new Date().toISOString());
  const updates = [];
  let agents = [];
  let games = [];
  let contract = null;
  let speech = false;
  let legion = false;

  function character() {
    const row = agents.find((agent) => agent.role === 'companion' && agent.enabled)
      || agents.find((agent) => agent.enabled)
      || null;
    return {
      name: row ? row.name : 'Companion',
      role: row ? row.role : 'companion',
      model: MODEL,
      speech: speech ? 'ollama' : 'catalog',
      live: speech || legion,
      legionChat: 'POST /v1/agents/:role/chat needs a Grudge ID JWT',
    };
  }

  function bot() {
    return { name: 'Source bot', live: true, nostr: false };
  }

  function summary() {
    const who = character();
    return who.name + (who.live ? ' is live' : ' is offline')
      + '. Source bot is listening. ' + updates.length + ' update'
      + (updates.length === 1 ? '' : 's') + ' recorded. Production deploy stays closed.';
  }

  function snapshot() {
    return {
      ok: true,
      production: false,
      summary: summary(),
      character: character(),
      bot: bot(),
      npc: { ...NPC_LAW, wrote: false },
      agents: { count: agents.length, roles: agents.map((agent) => agent.role).filter(Boolean) },
      games: { count: games.length, ids: games.map((game) => game.id).filter(Boolean) },
      contract: contract && {
        topic: contract.topic,
        cook: contract.cook,
        spawnHttp: contract.spawnHttp,
        write: contract.write,
        playerSsot: contract.playerSsot,
      },
      updates: updates.slice(),
    };
  }

  async function refresh() {
    const [agentBody, gameBody, contractBody, tags] = await Promise.all([
      readJson(fetchFn, LEGION + '/v1/agents', 8000).catch(() => null),
      readJson(fetchFn, LEGION + '/v1/games', 8000).catch(() => null),
      readJson(fetchFn, LEGION + '/v1/spawn/deploy', 8000).catch(() => null),
      readJson(fetchFn, 'http://127.0.0.1:11434/api/tags', 2000).catch(() => null),
    ]);
    agents = agentBody && Array.isArray(agentBody.agents) ? agentBody.agents : [];
    games = gameBody && Array.isArray(gameBody.games) ? gameBody.games : [];
    contract = contractBody && contractBody.ok ? contractBody : null;
    legion = agents.length > 0 || games.length > 0;
    const models = tags && Array.isArray(tags.models) ? tags.models : [];
    speech = models.some((model) => model && (model.name === MODEL || model.name === MODEL + ':latest' || String(model.model || '').startsWith(MODEL)));
    return snapshot();
  }

  function remember(row) {
    updates.unshift(row);
    if (updates.length > 40) updates.pop();
    return row;
  }

  function pushUpdate(text) {
    const parsed = classify(text);
    if (!parsed || parsed.kind !== 'update') return null;
    const at = clock();
    if (parsed.system === 'npc') {
      return remember({
        at, system: 'npc', note: parsed.text, applied: true, wrote: false,
        matched: NPC_LAW.brain,
      });
    }
    if (parsed.system === 'agent') {
      const role = parsed.text.split(/\s+/)[0].toLowerCase();
      const hit = agents.find((agent) => agent.role === role);
      return remember({
        at, system: 'agent', note: parsed.text, role,
        applied: !!hit, wrote: false,
        matched: hit ? hit.role : '',
      });
    }
    const token = parsed.text.split(/\s+/)[0].toLowerCase();
    const hit = games.find((game) => game.id === token || String(game.name || '').toLowerCase() === token);
    return remember({
      at, system: 'games', note: parsed.text, id: hit ? hit.id : token,
      applied: !!hit, wrote: false,
      matched: hit ? hit.id : '',
      host: hit ? hit.host : '',
    });
  }

  function ack(update) {
    const name = character().name;
    if (!update.applied) {
      const label = update.system === 'agent' ? 'role' : 'game';
      return name + ': no Legion ' + label + ' matched. Nothing was written.';
    }
    return name + ': recorded ' + (update.matched || update.system) + '. Production deploy stays closed.';
  }

  async function reply(text) {
    const who = character();
    const line = clean(text, 400);
    const fallback = who.name + ': Legion lists ' + agents.length + ' agents and ' + games.length
      + ' games. NPC law is unchanged. I am not writing a deploy.';
    if (!speech) return fallback;
    try {
      const response = await fetchFn(OLLAMA, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          stream: false,
          messages: [
            {
              role: 'system',
              content: 'You are ' + who.name + ', Legion role ' + who.role
                + ', speaking in the Zellous source channel. One or two sentences. '
                + 'NPC numbers stay detection 25 m, aggro 15 m, assist 30 m, leash 50 m, '
                + 'melee telegraph at least 0.35 s, spell 1.6 s. '
                + 'Do not claim a production deploy. Player bag stays on Railway.',
            },
            { role: 'user', content: line },
          ],
          options: { num_predict: 80 },
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) return fallback;
      const body = await response.json();
      const said = clean(body && body.message && body.message.content, 240);
      if (!said || said.includes('sak_') || said.includes('sbk_')) return fallback;
      return who.name + ': ' + said;
    } catch {
      return fallback;
    }
  }

  return { refresh, pushUpdate, ack, reply, snapshot };
}
