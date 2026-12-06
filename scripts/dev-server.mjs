#!/usr/bin/env node

import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import url from 'node:url';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { pagePin } from './ship/pins.mjs';
import { writeImportmap } from './ship/csp.mjs';
import { createFleetSource } from './fleet-source.mjs';

const ROOT = path.resolve(process.argv[2] ?? 'docs');
const PORT = Number(process.env.PORT ?? process.argv[3] ?? 5175);

const CDN_WIREWEAVE = 'https://cdn.jsdelivr.net/gh/AnEntrypoint/wireweave@' + pagePin('wireweave') + '/';

const SIBLINGS = path.dirname(path.dirname(path.resolve('.')));
const MOUNTS = [
  { prefix: '/deps/design/', dir: path.join(path.dirname(ROOT), '..', 'design') },
  { prefix: '/deps/wireweave/', dir: process.env.WIREWEAVE_DIR || path.join(path.dirname(ROOT), '..', 'wireweave') },
].map((m) => ({ ...m, real: path.resolve(m.dir) }));

const LOCAL_DEFAULT = process.env.ZELLOUS_LOCAL_DEPS === '1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function mountFor(pathname) {
  for (const m of MOUNTS) if (pathname === m.prefix.slice(0, -1) || pathname.startsWith(m.prefix)) return m;
  return null;
}

function localize(html) {
  const local = html
    .replace(/\s+integrity="[^"]*"/g, '')
    .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/AnEntrypoint\/design@[^/\s"']+\//g, '/deps/design/')
    .split(CDN_WIREWEAVE).join('/deps/wireweave/');
  return local.includes('<script type="importmap">') ? writeImportmap(local, (map) => { delete map.integrity; }) : local;
}

function send(res, code, body, headers = {}) {
  res.writeHead(code, {
    'Cache-Control': 'no-store, must-revalidate',
    'Pragma': 'no-cache',
    ...headers,
  });
  res.end(body);
}

const sourceClients = new Set();
let spawnLive = false;
const fleet = createFleetSource();

function sourceEvent(name, data) {
  const chunk = 'event: ' + name + '\ndata: ' + JSON.stringify(data) + '\n\n';
  for (const client of sourceClients) client.write(chunk);
}

function helloPayload() {
  const snap = fleet.snapshot();
  return { listener: 'spawn', live: spawnLive, character: snap.character, bot: snap.bot };
}

async function ingest(text, from, address) {
  const line = String(text || '').slice(0, 400);
  if (!line || line.includes('sak_') || line.includes('sbk_')) return;
  if (address === 'say') {
    sourceEvent('line', { text: line.slice(0, 200), from: 'bot' });
    return;
  }
  sourceEvent('line', { text: line, from });
  const update = fleet.pushUpdate(line);
  if (update) {
    sourceEvent('deploy', { summary: fleet.snapshot().summary, update });
    if (from !== 'bot') sourceEvent('line', { text: fleet.ack(update), from: 'bot' });
    return;
  }
  if (address === 'bot' && from !== 'bot') {
    const said = await fleet.reply(line);
    sourceEvent('line', { text: said, from: 'bot' });
  }
}

function startSpawnListener() {
  const bin = path.join(os.homedir(), '.bun', 'bin', 'spawn.exe');
  if (!fs.existsSync(bin)) return;
  const env = { ...process.env };
  delete env.SPAWN_TOKEN;
  env.SPAWN_TOKEN_FILE = path.join(os.homedir(), '.spawn', 'SPAWN_TOKEN');
  const child = spawn(bin, ['events', '--kind', 'chat_mention'], { env, windowsHide: true });
  const onLine = (buf) => {
    for (const line of buf.toString('utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.includes('sak_') || trimmed.includes('sbk_')) continue;
      let row = null;
      try { row = JSON.parse(trimmed); } catch { row = null; }
      const text = row && (row.message || (row.chat && row.chat.text) || '');
      if (text) ingest(text, 'spawn', '');
    }
  };
  child.stdout.on('data', onLine);
  child.stderr.on('data', onLine);
  child.on('spawn', () => { spawnLive = true; sourceEvent('hello', helloPayload()); });
  child.on('exit', () => { spawnLive = false; sourceEvent('hello', helloPayload()); });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 4096) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(url.parse(req.url).pathname);
  } catch {
    return send(res, 400, 'bad request');
  }
  if (pathname === '/fleet-links') {
    if (req.method !== 'GET') return send(res, 405, 'method');
    let telegram = { ok: false, name: 'grudagamebot', url: 'https://t.me/grudagamebot', model: '', tools: 0 };
    try {
      const response = await fetch('https://grudge-agent-bot-production.up.railway.app/health', { signal: AbortSignal.timeout(8000) });
      const body = await response.json();
      telegram = {
        ok: !!body.ok,
        name: typeof body.bot === 'string' ? body.bot : 'grudagamebot',
        url: 'https://t.me/grudagamebot',
        model: typeof body.model === 'string' ? body.model : '',
        tools: Number(body.tools) || 0,
      };
    } catch { /* public health unread; the t.me link still stands */ }
    return send(res, 200, JSON.stringify({ telegram }), { 'Content-Type': 'application/json; charset=utf-8' });
  }
  if (pathname === '/fleet-deploy') {
    if (req.method !== 'GET') return send(res, 405, 'method');
    await fleet.refresh();
    sourceEvent('hello', helloPayload());
    return send(res, 200, JSON.stringify(fleet.snapshot()), { 'Content-Type': 'application/json; charset=utf-8' });
  }
  if (pathname === '/spawn-source') {
    if (req.method === 'GET') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      sourceClients.add(res);
      res.write('event: hello\ndata: ' + JSON.stringify(helloPayload()) + '\n\n');
      req.on('close', () => sourceClients.delete(res));
      return;
    }
    if (req.method === 'POST') {
      try {
        const raw = await readBody(req);
        const body = raw ? JSON.parse(raw) : {};
        const address = body.address === 'bot' || body.address === 'say' ? body.address : '';
        await ingest(body.text, 'channel', address);
        return send(res, 204, '');
      } catch {
        return send(res, 400, 'bad request');
      }
    }
    return send(res, 405, 'method');
  }
  const query = url.parse(req.url, true).query;

  const mount = mountFor(pathname);
  let target;
  if (mount) {
    target = path.join(mount.real, pathname.slice(mount.prefix.length));
  } else {
    target = path.resolve(path.join(ROOT, pathname));
  }
  const inside = mount ? target.startsWith(mount.real) : target === ROOT || target.startsWith(ROOT + path.sep);
  if (!inside) return send(res, 403, 'forbidden');

  let stat;
  try {
    stat = await fsp.stat(target);
  } catch {
    console.warn(`[404] ${pathname}`);
    return send(res, 404, `404 ${pathname}`);
  }
  if (stat.isDirectory()) target = path.join(target, 'index.html');

  let body;
  try {
    body = await fsp.readFile(target);
  } catch {
    console.warn(`[404] ${pathname}`);
    return send(res, 404, `404 ${pathname}`);
  }

  const ext = path.extname(target).toLowerCase();
  const type = MIME[ext] ?? 'application/octet-stream';

  if (ext === '.html') {
    const wantLocal = query.local === '1' || (LOCAL_DEFAULT && query.cdn !== '1');
    if (wantLocal) {
      body = Buffer.from(localize(body.toString('utf8')), 'utf8');
      console.log(`[local-deps] ${pathname}`);
    }
  }

  send(res, 200, body, { 'Content-Type': type, 'Content-Length': body.length });
});

// Started by a witness: it goes when its starter does, however that one died.
const starter = Number(process.env.DIES_WITH || 0);
if (starter) setInterval(() => { try { process.kill(starter, 0); } catch { process.exit(0); } }, 1000).unref();

fleet.refresh().then(() => sourceEvent('hello', helloPayload())).catch(() => {});
startSpawnListener();
server.listen(PORT, '127.0.0.1', () => {
  console.log(`serving ${ROOT} at http://127.0.0.1:${PORT}/`);
  console.log(`nostr-chat: http://127.0.0.1:${PORT}/nostr-chat/`);
  for (const m of MOUNTS) {
    console.log(`  ${m.prefix} -> ${fs.existsSync(m.real) ? m.real : m.real + '  (MISSING)'}`);
  }
  console.log(`local deps: ${LOCAL_DEFAULT ? 'ON' : 'off'} (env ZELLOUS_LOCAL_DEPS=1 to flip, ?local=1 / ?cdn=1 per request)`);
});
