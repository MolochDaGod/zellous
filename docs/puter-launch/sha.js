// Low-end key for a CDN object that is already named value.<sha256>.
// The 12 hex characters are a prefix of that hash. The GLB stays on the CDN.

const BAKED = /value\.([0-9a-f]{64})/i;
const HOSTS = ['https://assets.grudge-studio.com/', 'https://www.spawn.co/'];

export function lowEndKey(input) {
  const text = String(input || '').trim();
  const baked = text.match(BAKED);
  if (!baked) return null;
  const sha = baked[1].toLowerCase();
  return { k: sha.slice(0, 12), sha, url: text.slice(0, 500) };
}

export function shaAllowed(input) {
  const text = String(input || '').trim();
  if (lowEndKey(text)) return true;
  return HOSTS.some((host) => text.startsWith(host)) && text.length <= 500;
}

export async function sha256hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function lowEndRecord(input) {
  const baked = lowEndKey(input);
  if (baked) return baked;
  const text = String(input || '').trim().slice(0, 500);
  if (!shaAllowed(text)) return null;
  const sha = await sha256hex(text);
  return { k: sha.slice(0, 12), sha, url: text };
}
