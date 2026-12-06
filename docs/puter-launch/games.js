// Spawn doors already used by the Grudge layer. Warlords is the only world
// that reads characterId, and only inside linkQuery.

export const WARLORDS = 'https://www.spawn.co/@racalvin/grudge-warlords';
export const LOCAL_NOSTR = 'http://127.0.0.1:5175/nostr-chat/';

const HERO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const GAMES = [
  { id: 'warlords', label: 'Grudge Warlords', url: WARLORDS },
  { id: 'links', label: 'Grudge Links', url: 'https://www.spawn.co/@survival/grudge-links/play' },
  { id: 'poker', label: 'Spawn Poker', url: 'https://www.spawn.co/@survival/spawn-poker/play' },
  { id: 'ink', label: 'Reality Ink', url: 'https://www.spawn.co/@racalvin/reality-ink/play' },
  { id: 'nemesis', label: 'Nexus Nemesis', url: 'https://www.spawn.co/@survival/nexus-nemesis-season-1/play' },
  { id: 'newgame', label: 'New Game', url: 'https://www.spawn.co/@molochdadev/game-2/play' },
  { id: 'streets', label: 'THC Da Streets', url: 'https://www.spawn.co/@survival/thc-da-streets/play' },
];

export function playHref(game, hero) {
  if (!game || game.id !== 'warlords') return game?.url || WARLORDS;
  const id = String(hero || '').trim();
  const query = HERO_UUID.test(id) ? 'characterId=' + id + '&era=warlords' : 'era=warlords';
  return WARLORDS + '?linkQuery=' + encodeURIComponent(query);
}
