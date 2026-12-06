import { registerModule } from '../registry.js';
import { openSource, setListener, noteHeard, setSourceTitle } from '../../features/grudge-layer.js';

const seen = new Set();

function postLine(text, address) {
  const body = JSON.stringify({ text: String(text).slice(0, 400), address: address || '' });
  fetch('/spawn-source', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {});
}

function paintFleet(data) {
  if (!data) return;
  if (data.character) setListener('character', data.character.name || 'Character', !!data.character.live);
  if (data.bot) setListener('bot', data.bot.name || 'Bot', !!data.bot.live);
  if (data.summary) noteHeard(data.summary);
}

let linesArmed = false;

function watchLines() {
  const chat = window.chat;
  if (!chat || linesArmed) return !!chat;
  linesArmed = true;
  chat.addEventListener('messages', (e) => {
    const channel = window.state && window.state.currentChannel;
    if (!channel || channel.type !== 'source') return;
    const list = (e.detail && e.detail.list) || [];
    for (const message of list) {
      if (!message || !message.id || seen.has(message.id)) continue;
      seen.add(message.id);
      if (seen.size > 400) seen.delete(seen.values().next().value);
      postLine(message.text || message.content || '');
    }
  });
  return true;
}

function watchSpawn() {
  const stream = new EventSource('/spawn-source');
  stream.addEventListener('hello', (e) => {
    let data = {};
    try { data = JSON.parse(e.data) || {}; } catch { data = {}; }
    setListener('spawn', 'Spawn', !!data.live);
    if (data.character) setListener('character', data.character.name || 'Character', !!data.character.live);
    if (data.bot) setListener('bot', data.bot.name || 'Bot', !!data.bot.live);
  });
  stream.addEventListener('line', (e) => {
    let text = '';
    try { text = JSON.parse(e.data).text || ''; } catch { text = ''; }
    if (text) noteHeard(text.slice(0, 240));
  });
  stream.addEventListener('deploy', (e) => {
    let summary = '';
    try { summary = JSON.parse(e.data).summary || ''; } catch { summary = ''; }
    if (summary) noteHeard(summary);
  });
  stream.onerror = () => {
    setListener('spawn', 'Spawn', false);
    setListener('character', 'Character', false);
    setListener('bot', 'Bot', false);
  };
  return stream;
}

function loadDeploy() {
  return fetch('/fleet-deploy').then((response) => response.json()).then((data) => {
    paintFleet(data);
    return data;
  });
}

export function askCharacter() {
  openSourceChannel('');
  return loadDeploy().then((data) => {
    if (data && data.character && data.character.name) setSourceTitle(data.character.name);
    return data;
  }).catch(() => noteHeard('Character did not load'));
}

export function askBot(text) {
  openSourceChannel('');
  postLine(text, 'bot');
}

export function openDeploy() {
  openSourceChannel('');
  return loadDeploy().catch(() => noteHeard('Deployment did not load'));
}

export function openSourceChannel(url) {
  openSource(url);
  const channels = (window.state && window.state.channels) || [];
  const existing = channels.find((c) => c && (c.type === 'source' || c.name === 'source'));
  if (existing && window.ui && window.ui.actions && window.ui.actions.switchChannel) {
    window.ui.actions.switchChannel(existing);
    return;
  }
  const mgr = window.channelManager;
  if (!mgr || !mgr.create || !(window.state && window.state.currentServerId)) return;
  mgr.create('source', 'source', null).catch((e) => {
    if (window.ui && window.ui.showToast) window.ui.showToast((e && e.message) || 'Source channel was not created', 4000, 'info');
  });
}

registerModule({
  id: 'source-chat',
  kind: 'channelType',
  channelType: {
    type: 'source',
    label: 'Source',
    searchGlyph: '#',
    createOption: { label: 'Source', order: 7 },
    traits: { inRail: true, history: true, composer: 'standard', split: true, members: true, listeners: true },
  },
  setup(ctx) {
    const stream = watchSpawn();
    if (ctx.onDispose) ctx.onDispose(() => stream.close());
    const arm = () => { if (!watchLines()) setTimeout(arm, 300); };
    ctx.ready.then(arm, arm);
    window.__zellous = window.__zellous || {};
    window.__zellous.helpers = Object.assign(window.__zellous.helpers || {}, {
      sourceChat: { open: openSourceChannel, character: askCharacter, bot: askBot, deploy: openDeploy },
    });
    return {
      snapshot: () => ({ sourceChat: { listeners: true, character: true, bot: true, deploy: true } }),
      actions: {
        openSourceChannel: (url) => ctx.call(() => openSourceChannel(url)),
        askCharacter: () => ctx.call(() => askCharacter()),
        askBot: (text) => ctx.call(() => askBot(text)),
        openDeploy: () => ctx.call(() => openDeploy()),
      },
    };
  },
});
