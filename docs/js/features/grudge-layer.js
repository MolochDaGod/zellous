// Adjacent doors. Social rows match grudge-social 1.8.1 studio.js where live is true.
// ALE stays on the existing Legion and Catsot hosts. GRD reads a CDN GLB; it does not recompress.

export const SOCIAL_PLAY = 'https://www.spawn.co/@survival/grudge-links/play';

const spawnPlay = (address) => 'https://www.spawn.co/' + address + '/play';

export const DOORS = [
  { id: 'social', group: 'social', label: 'Grudge Social', url: SOCIAL_PLAY },
  { id: 'social-links', group: 'social', label: 'Grudge Links', url: spawnPlay('@survival/grudge-links') },
  { id: 'social-poker', group: 'social', label: 'Spawn Poker', url: spawnPlay('@survival/spawn-poker') },
  { id: 'social-ink', group: 'social', label: 'Reality Ink', url: spawnPlay('@racalvin/reality-ink') },
  { id: 'social-nemesis', group: 'social', label: 'Nexus Nemesis', url: spawnPlay('@survival/nexus-nemesis-season-1') },
  { id: 'social-newgame', group: 'social', label: 'New Game', url: spawnPlay('@molochdadev/game-2') },
  { id: 'social-streets', group: 'social', label: 'THC Da Streets', url: spawnPlay('@survival/thc-da-streets') },
  { id: 'social-warlords', group: 'social', label: 'Grudge Warlords', url: 'https://www.spawn.co/@racalvin/grudge-warlords' },
  { id: 'puter-launch', group: 'social', label: 'Puter launcher', url: 'https://puter.com/app/grudge-launch' },
  { id: 'social-warlords-site', group: 'social', label: 'Warlords site', url: 'https://grudgewarlords.com' },
  { id: 'social-craft', group: 'social', label: 'Warlords craft', url: 'https://grudgewarlords.com/craft/' },
  { id: 'social-id', group: 'social', label: 'Grudge ID', url: 'https://id.grudge-studio.com' },
  { id: 'assets-cdn', group: 'assets', label: 'Asset CDN', url: 'https://assets.grudge-studio.com' },
  { id: 'assets-weapons', group: 'assets', label: 'Weapon catalog', url: 'https://objectstore.grudge-studio.com/api/v1/master-weapons.json' },
  { id: 'assets-skills', group: 'assets', label: 'Weapon skills', url: 'https://objectstore.grudge-studio.com/api/v1/master-weaponSkills.json' },
  { id: 'assets-armor', group: 'assets', label: 'Armour catalog', url: 'https://objectstore.grudge-studio.com/api/v1/master-armor.json' },
  { id: 'assets-hands', group: 'assets', label: 'Hand weapons', url: 'https://assets.grudge-studio.com/weapons/hand/kickinit/kickinit_bow.glb' },
  { id: 'ale-legion', group: 'ale', label: 'ALE · Legion', url: 'https://ai.grudge-studio.com' },
  { id: 'ale-catsot', group: 'ale', label: 'ALE · Catsot', url: 'https://build.grudge-studio.com' },
  { id: 'grd', group: 'grd', label: 'GRD compression', url: null },
];

export const GRD_SAMPLE = 'https://assets.grudge-studio.com/weapons/hand/kickinit/kickinit_bow.glb';

// Live fleet pages. The GLB page reads its catalog itself; it does not take ?src= or ?id=.
export const SYSTEMS = [
  { cmd: 'internal', label: 'Internal', url: 'https://info.grudge-studio.com/admin.html' },
  { cmd: 'containers', label: 'AI containers', url: 'https://ai.grudge-studio.com/' },
  { cmd: 'glb', label: 'GLB viewer', url: 'https://info.grudge-studio.com/3d.html' },
  { cmd: 'pipeline', label: 'Grudge pipeline', url: 'https://pipeline.grudge-studio.com/' },
];

export const doorById = (id) => DOORS.find((d) => d.id === id);

export function systemCommand(cmd, rest) {
  const hit = SYSTEMS.find((s) => s.cmd === cmd);
  if (!hit) return null;
  const arg = String(rest || '').trim();
  return {
    cmd: hit.cmd,
    label: hit.label,
    url: hit.url,
    ...(hit.cmd === 'glb' && arg ? { note: 'The GLB viewer loads from the ObjectStore catalog.' } : {}),
  };
}

let systemPanel;
const roster = new Map();

function paintListeners() {
  if (!systemPanel) return;
  const names = [...roster.values()];
  systemPanel.listeners.textContent = names.length ? 'Listeners: ' + names.join(', ') : 'Listeners: none';
}

export function setListener(id, label, live) {
  if (live) roster.set(id, label);
  else roster.delete(id);
  paintListeners();
}

export function listenerNames() {
  return [...roster.values()];
}

let lastHeard = '';

export function noteHeard(text) {
  if (!text) return;
  lastHeard = text;
  if (!systemPanel) return;
  systemPanel.heard.textContent = text;
}

function ensurePanel() {
  if (systemPanel) return systemPanel;
  const root = document.createElement('div');
  root.className = 'grudge-system';
  root.hidden = true;
  const bar = document.createElement('div');
  bar.className = 'grudge-system-bar';
  const title = document.createElement('p');
  title.className = 'grudge-system-title';
  const source = document.createElement('a');
  source.className = 'grudge-system-source';
  source.target = '_blank';
  source.rel = 'noopener';
  const listeners = document.createElement('p');
  listeners.className = 'grudge-system-listeners';
  listeners.textContent = 'Listeners: none';
  const heard = document.createElement('p');
  heard.className = 'grudge-system-listeners';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'modal-btn secondary';
  close.textContent = 'Close';
  const links = document.createElement('div');
  links.className = 'grudge-system-links';
  links.hidden = true;
  const frame = document.createElement('iframe');
  frame.className = 'grudge-system-frame';
  frame.referrerPolicy = 'no-referrer';
  bar.append(title, source, listeners, heard, close);
  root.append(bar, links, frame);
  document.body.appendChild(root);
  const hide = () => {
    root.hidden = true;
    root.classList.remove('grudge-system-dock', 'grudge-system-fleet');
    links.hidden = true;
    links.replaceChildren();
    frame.removeAttribute('src');
  };
  close.addEventListener('click', hide);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !root.hidden) hide();
  });
  systemPanel = { root, title, source, listeners, heard, links, frame, hide };
  paintListeners();
  if (lastHeard) heard.textContent = lastHeard;
  return systemPanel;
}

export function setSourceTitle(text) {
  const panel = ensurePanel();
  panel.title.textContent = text || 'Source';
}

function showSource(url) {
  const panel = ensurePanel();
  const sameChat = !url || url === location.href || url.startsWith(location.origin + '/nostr-chat');
  panel.source.textContent = url || location.href;
  panel.source.href = url || location.href;
  if (sameChat) panel.frame.removeAttribute('src');
  else {
    panel.frame.title = panel.title.textContent;
    panel.frame.src = url;
  }
  panel.root.hidden = false;
}

function hideFleetLinks(panel) {
  panel.root.classList.remove('grudge-system-fleet');
  panel.links.hidden = true;
  panel.links.replaceChildren();
}

export function openSystem(system) {
  if (!system || !system.url) return;
  const panel = ensurePanel();
  panel.root.classList.remove('grudge-system-dock');
  hideFleetLinks(panel);
  panel.title.textContent = system.label;
  showSource(system.url);
}

export function openSource(url) {
  const panel = ensurePanel();
  panel.root.classList.add('grudge-system-dock');
  hideFleetLinks(panel);
  panel.title.textContent = 'Source';
  showSource(url || location.href);
  paintListeners();
  if (lastHeard) panel.heard.textContent = lastHeard;
}

const LEGION_URL = 'https://ai.grudge-studio.com/';
const CANONICAL_URL = 'https://objectstore.grudge-studio.com/api/v1/fleet-canonical.json';
const INFO_URL = 'https://info.grudge-studio.com/';
const TELEGRAM_URL = 'https://t.me/grudagamebot';

function linkAnchor(label, href) {
  const anchor = document.createElement('a');
  anchor.className = 'grudge-system-source';
  anchor.href = href;
  anchor.target = '_blank';
  anchor.rel = 'noopener';
  anchor.textContent = label;
  return anchor;
}

function linkButton(label, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'grudge-system-jump';
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

export async function openFleetBoard(kind) {
  const panel = ensurePanel();
  panel.root.classList.add('grudge-system-dock', 'grudge-system-fleet');
  const titles = { telegram: 'Telegram agent', canonical: 'Canonical systems', engines: 'Game engines' };
  panel.title.textContent = titles[kind] || titles.engines;
  panel.source.textContent = kind === 'telegram' ? TELEGRAM_URL : kind === 'canonical' ? CANONICAL_URL : LEGION_URL;
  panel.source.href = panel.source.textContent;
  if (kind === 'telegram') panel.frame.removeAttribute('src');
  else {
    panel.frame.title = panel.title.textContent;
    panel.frame.src = kind === 'canonical' ? INFO_URL : LEGION_URL;
  }
  panel.root.hidden = false;
  panel.links.hidden = false;
  panel.links.replaceChildren(
    linkAnchor('Legion', LEGION_URL),
    linkButton('Terminal', () => {
      import('./terminal-entry.js').then((mod) => mod.openTerminalShare()).catch(() => noteHeard('Terminal did not open'));
    }),
    linkAnchor('Telegram', TELEGRAM_URL),
    linkAnchor('Canonical', CANONICAL_URL),
    linkButton('Deploy', () => {
      const board = window.__zellous && window.__zellous.helpers && window.__zellous.helpers.sourceChat;
      if (board && board.deploy) board.deploy();
      else noteHeard('Deploy log did not open');
    }),
  );
  noteHeard('Loading engines');
  try {
    const [games, canon, local] = await Promise.all([
      fetch('https://ai.grudge-studio.com/v1/games').then((response) => response.json()),
      fetch(CANONICAL_URL).then((response) => response.json()),
      fetch('/fleet-links').then((response) => (response.ok ? response.json() : null)).catch(() => null),
    ]);
    const telegram = (local && local.telegram) || { name: 'grudagamebot', ok: false, tools: 0, model: '' };
    const seen = new Set();
    const rows = [];
    for (const game of (games && games.games) || []) {
      if (!game || !game.host || seen.has(game.host)) continue;
      seen.add(game.host);
      rows.push({ name: game.name || game.id, host: game.host, role: game.legion_role || '' });
    }
    const live = (canon && canon.directory && canon.directory.liveGames) || {};
    for (const [name, host] of Object.entries(live)) {
      if (typeof host !== 'string' || seen.has(host)) continue;
      seen.add(host);
      rows.push({ name, host, role: '' });
    }
    const truth = (canon && canon.oneTruth) || {};
    for (const [name, host] of Object.entries(truth)) {
      if (typeof host !== 'string' || !host.startsWith('https://') || seen.has(host)) continue;
      seen.add(host);
      rows.push({ name, host, role: 'canonical' });
    }
    for (const row of rows) panel.links.append(linkAnchor(row.role ? row.name + ' · ' + row.role : row.name, row.host));
    const who = telegram.ok
      ? 'Telegram @' + telegram.name + (telegram.tools ? ', ' + telegram.tools + ' tools' : '') + (telegram.model ? ', ' + telegram.model : '')
      : 'Telegram @grudagamebot';
    noteHeard(who + '. ' + rows.length + ' engines. Production deploy stays closed.');
  } catch {
    noteHeard('Engine list did not load. Legion, Telegram, and Canonical stay linked.');
  }
}

const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

export function readGlbCompression(bytes) {
  if (!bytes || bytes.length < 20) throw new Error('not a GLB');
  if (u32(bytes, 0) !== 0x46546c67) throw new Error('not a GLB');
  const version = u32(bytes, 4);
  const length = u32(bytes, 8);
  const jsonLen = u32(bytes, 12);
  if (u32(bytes, 16) !== 0x4e4f534a) throw new Error('GLB has no JSON chunk');
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLen)));
  const used = json.extensionsUsed || [];
  const required = json.extensionsRequired || [];
  return {
    version,
    length,
    bytes: bytes.length,
    meshes: (json.meshes || []).length,
    extensionsUsed: used,
    extensionsRequired: required,
    draco: used.includes('KHR_draco_mesh_compression'),
    meshopt: used.includes('EXT_meshopt_compression'),
  };
}
