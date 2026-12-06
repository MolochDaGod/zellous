#!/usr/bin/env node
// Upload docs/puter-launch to the live Sites root and attach the app + worker.
// Token stays in the Puter CLI config. This script prints URLs only.
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, '..', 'docs', 'puter-launch');
const sub = 'grudge-systems';
const root = '/MolochDaDev/sites/' + sub + '/deployment';
const agentPath = '/MolochDaDev/sites/' + sub + '/agent.js';
const page = 'spawn.html';

const require = createRequire(import.meta.url);
const puterMod = require('C:/Users/nugye/npm-global/node_modules/puter-cli/node_modules/@heyputer/puter.js');
const puter = puterMod.puter || puterMod.default || puterMod;
const cfg = JSON.parse(fs.readFileSync(path.join(process.env.APPDATA, 'puter-cli-nodejs/Config/config.json'), 'utf8'));
puter.setAuthToken(cfg.profiles[0].token);

function quiet(err) {
  return String(err?.message || err || 'puter error').replace(/eyJ[\w-]{20,}/g, '[redacted]').slice(0, 300);
}

const files = [
  ['index.html', page],
  ['launch.css', 'launch.css'],
  ['launch.js', 'launch.js'],
  ['games.js', 'games.js'],
  ['sha.js', 'sha.js'],
  ['agent.json', 'agent.json'],
];
for (const [local, remote] of files) {
  await puter.fs.write(root + '/' + remote, fs.readFileSync(path.join(src, local)));
}
await puter.fs.write(agentPath, fs.readFileSync(path.join(src, 'agent.js')));

console.log('site https://' + sub + '.puter.site/' + page);

let workerUrl = '';
try {
  const created = await puter.workers.create('grudge-launch', agentPath, { sandbox: false });
  workerUrl = created?.url || created?.result?.url || '';
} catch (err) {
  const message = quiet(err);
  console.log('worker ' + message);
  try {
    const existing = await puter.workers.get('grudge-launch');
    workerUrl = existing?.url || '';
  } catch { /* listed below */ }
}
if (!workerUrl) {
  try {
    const list = await puter.workers.list();
    const row = (Array.isArray(list) ? list : []).find((w) => String(w?.name || w?.workerName || '').toLowerCase() === 'grudge-launch');
    workerUrl = row?.url || '';
  } catch (err) { console.log('workers.list ' + quiet(err)); }
}
if (workerUrl && !/token|eyJ/i.test(workerUrl)) {
  fs.writeFileSync(path.join(src, 'agent.json'), JSON.stringify({ worker: workerUrl }) + '\n');
  await puter.fs.write(root + '/agent.json', fs.readFileSync(path.join(src, 'agent.json')));
  console.log('worker ' + workerUrl);
} else {
  console.log('worker url missing');
}

try {
  const apps = await puter.apps.list();
  const names = (apps || []).map((a) => a.name);
  console.log('apps ' + names.filter((n) => /launch|warlord|grudge/i.test(n)).join(', '));
  if (!names.includes('grudge-launch')) {
    await puter.apps.create({
      name: 'grudge-launch',
      indexURL: 'https://' + sub + '.puter.site/' + page,
      title: 'Grudge launch',
      description: 'Spawn launcher, local Nostr chat, short CDN keys',
    });
  } else {
    await puter.apps.update('grudge-launch', { indexURL: 'https://' + sub + '.puter.site/' + page });
  }
  console.log('app https://puter.com/app/grudge-launch index https://' + sub + '.puter.site/' + page);
} catch (err) {
  console.log('app ' + quiet(err));
}
