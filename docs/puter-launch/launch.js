import { GAMES, LOCAL_NOSTR, playHref } from './games.js';
import { lowEndRecord } from './sha.js';

const list = document.querySelector('#game-list');
const hero = document.querySelector('#hero');
const heroNote = document.querySelector('#hero-note');
const asset = document.querySelector('#asset');
const storeOut = document.querySelector('#store-out');
const askInput = document.querySelector('#ask');
const askOut = document.querySelector('#ask-out');

document.querySelector('#nostr-local').href = LOCAL_NOSTR;

function paintGames() {
  list.replaceChildren();
  for (const game of GAMES) {
    const link = document.createElement('a');
    link.className = 'game';
    link.target = '_blank';
    link.rel = 'noopener';
    link.href = playHref(game, hero.value);
    const name = document.createElement('strong');
    name.textContent = game.label;
    const kind = document.createElement('span');
    kind.textContent = game.id === 'warlords' ? 'linkQuery' : 'spawn';
    link.append(name, kind);
    list.append(link);
  }
  const id = hero.value.trim();
  heroNote.textContent = id
    ? 'Warlords keeps this id only when it is a character uuid. The bag stays on the account.'
    : 'Leave the hero id empty to open Warlords with era=warlords.';
}

hero.addEventListener('input', paintGames);
paintGames();

async function workerUrl() {
  try {
    const res = await fetch('agent.json');
    if (!res.ok) return '';
    const body = await res.json();
    return typeof body.worker === 'string' ? body.worker : '';
  } catch {
    return '';
  }
}

document.querySelector('#store-key').addEventListener('click', async () => {
  const record = await lowEndRecord(asset.value);
  if (!record) {
    storeOut.textContent = 'Use a value.<64 hex>.glb name or an assets.grudge-studio.com / spawn.co URL.';
    return;
  }
  storeOut.textContent = record.k + '  ' + record.sha;
  const worker = await workerUrl();
  if (worker) {
    const res = await fetch(worker.replace(/\/$/, '') + '/sha', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: record.url }),
    });
    storeOut.textContent = record.k + (res.ok ? ' stored' : ' key only (' + res.status + ')');
  }
  if (window.puter?.auth?.isSignedIn?.()) {
    await puter.kv.set('launch:sha:' + record.k, { k: record.k, sha: record.sha });
  }
});

document.querySelector('#ask-go').addEventListener('click', async () => {
  const q = askInput.value.trim().slice(0, 400);
  if (!q) return;
  if (!window.puter?.ai?.chat) {
    askOut.textContent = 'The Puter helper loads with js.puter.com. Open this page from the Puter site.';
    return;
  }
  askOut.textContent = 'Asking…';
  try {
    if (!puter.auth.isSignedIn()) await puter.auth.signIn();
    const reply = await puter.ai.chat([
      { role: 'system', content: 'You help pick an existing Grudge door: Warlords, Links, Poker, Ink, Nemesis, New Game, Streets, or the local Nostr chat. Do not invent games, items, or saves. Two sentences at most.' },
      { role: 'user', content: q },
    ], false, { model: 'gpt-4o-mini' });
    askOut.textContent = typeof reply === 'string' ? reply : (reply?.message?.content || reply?.text || 'No reply.');
  } catch (err) {
    askOut.textContent = err?.message || 'The helper did not answer.';
  }
});
