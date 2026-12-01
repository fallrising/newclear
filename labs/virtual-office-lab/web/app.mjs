import {present} from './presentation.mjs';

let snapshot;
let view;
let lastSuccess;
let timer;
let active;
let resume = false;
let failures = 0;
let connected = false;
let scene;
let selectedId;
let detailTrigger;
let revisions = new Map();

const connection = document.querySelector('#connection');
const updated = document.querySelector('#last-success');
const agents = document.querySelector('#agents');
const stage = document.querySelector('#office-stage');
const night = document.querySelector('#night-overlay');
const details = document.querySelector('#agent-details');
const detailName = document.querySelector('#detail-name');
const dataMode = document.querySelector('#data-mode');
const count = document.querySelector('#agent-count');
const empty = document.querySelector('#roster-empty');
const rows = new Map();
const destinations = {meeting: '會議室', rest: '休息區', exit: '出口'};
let displayedIds = [];

function setText(node, value) {
  if (node && node.textContent !== value) node.textContent = value;
}

function text(tag, value = '', className = '') {
  const node = document.createElement(tag);
  node.className = className;
  setText(node, value);
  return node;
}

function makeRow(id) {
  const item = document.createElement('li');
  const name = text('h3');
  const state = text('p', '', 'agent-state');
  const summary = text('p', '', 'agent-summary');
  const badges = text('p', '', 'agent-badges');
  item.append(name, state, summary, badges);
  let trigger;
  if (details) {
    item.dataset.agent = id;
    trigger = text('button', '›', 'agent-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-controls', 'agent-details');
    trigger.addEventListener('click', () => selectAgent(id, trigger));
    item.append(trigger);
  }
  return {item, name, state, summary, badges, trigger};
}

function renderRoster(bots) {
  const ids = bots.map(bot => bot.id);
  for (const id of rows.keys()) {
    if (!ids.includes(id)) rows.delete(id);
  }
  for (const bot of bots) {
    const row = rows.get(bot.id) ?? makeRow(bot.id);
    rows.set(bot.id, row);
    row.item.className = bot.alert ? 'alert' : '';
    if (row.trigger) {
      row.item.dataset.status = bot.unreported ? 'unreported' : (bot.alert ? bot.reportedStatus : bot.status);
      row.item.dataset.stale = String(bot.stale);
      row.trigger.setAttribute('aria-label', `${bot.name} · ${bot.label} · 查看詳情`);
    }
    setText(row.name, bot.name);
    setText(row.state, `${bot.role} · ${bot.label}`);
    setText(row.summary, bot.summary);
    setText(row.badges, agentAnnotations(bot));
  }
  // Update in place on ordinary polls so the focused button stays in the DOM.
  if (ids.length !== displayedIds.length || ids.some((id, index) => id !== displayedIds[index])) {
    agents.replaceChildren(...ids.map(id => rows.get(id).item));
    displayedIds = ids;
  }
  setText(count, `${bots.length} 位`);
  if (empty) {
    empty.hidden = bots.length > 0;
    setText(empty, '目前沒有 Agent。');
  }
}

function agentAnnotations(bot) {
  const destination = destinations[bot.zone];
  return (destination ? [...bot.badges, destination] : bot.badges).join(' · ');
}

function renderDetails() {
  if (!details) return;
  const bot = view?.bots.find(bot => bot.id === selectedId);
  details.hidden = !bot;
  for (const [id, row] of rows) row.trigger.setAttribute('aria-expanded', String(id === bot?.id));
  scene?.select(bot?.id);
  if (!bot) {
    selectedId = undefined;
    return;
  }
  const lastSeen = snapshot.bots.find(raw => raw.id === bot.id)?.lastSeen;
  const seen = typeof lastSeen === 'string' && Number.isFinite(Date.parse(lastSeen))
    ? new Date(lastSeen).toISOString() : '尚無回報';
  setText(detailName, bot.name);
  setText(document.querySelector('#detail-role'), bot.role);
  setText(document.querySelector('#detail-status'), bot.label);
  setText(document.querySelector('#detail-summary'), bot.summary);
  setText(document.querySelector('#detail-badges'), agentAnnotations(bot));
  setText(document.querySelector('#detail-seen'), `最後回報：${seen}`);
}

function selectAgent(id, trigger) {
  if (!view?.bots.some(bot => bot.id === id)) return;
  selectedId = id;
  detailTrigger = trigger ?? rows.get(id)?.trigger;
  renderDetails();
  detailName.focus();
}

function validSceneTime() {
  return typeof snapshot?.serverTime === 'string' && Number.isFinite(Date.parse(snapshot.serverTime));
}

function showSceneFallback() {
  scene = undefined;
  stage.dataset.scene = 'unavailable';
  stage.querySelector('#scene-message').hidden = false;
  stage.querySelector('.camera-controls').hidden = true;
  setText(stage.querySelector('#scene-status'), '3D 場景無法使用。');
}

function render(completed = [], reset = false) {
  if (!snapshot) {
    setText(connection, '連線中斷：尚無資料');
    if (connection.dataset) connection.dataset.connection = 'offline';
    if (empty) setText(empty, '尚無狀態可顯示。');
    return;
  }

  const next = present(snapshot, {connected, nightEnabled: Boolean(night?.checked && validSceneTime())});
  if (!connected && view) {
    const previous = new Map(view.bots.map(bot => [bot.id, bot]));
    for (const bot of next.bots) {
      const last = previous.get(bot.id);
      if (last) {
        bot.zone = last.zone;
        bot.position = last.position;
      }
    }
  }
  view = next;
  setText(connection, view.banner);
  if (connection.dataset) connection.dataset.connection = connected ? view.mode : 'offline';
  if (dataMode) {
    dataMode.hidden = connected || !view.simulated;
    setText(dataMode, view.simulated ? '模擬資料' : '');
  }
  setText(updated, `上次成功：${lastSuccess}`);
  renderRoster(view.bots);
  updateScene(completed, reset);
  renderDetails();
}

function updateScene(completed = [], reset = false) {
  if (!scene || !view) return;
  try {
    scene.update(view, {completed, reset, nightEnabled: Boolean(night?.checked && validSceneTime()), time: snapshot.serverTime});
  } catch {
    scene.dispose();
    showSceneFallback();
  }
}

function observeRevisions(candidate, sameSource) {
  const next = new Map();
  const completed = [];
  for (const bot of candidate.bots) {
    if (!Number.isSafeInteger(bot.revision) || bot.revision < 0) continue;
    const previous = sameSource ? revisions.get(bot.id) : undefined;
    if (connected && previous && bot.revision > previous.highest && !bot.stale && !previous.stale && bot.status === 'done'
      && !bot.alert && !['needs-you', 'error'].includes(bot.reportedStatus)) {
      completed.push(bot.id);
    }
    next.set(bot.id, {highest: Math.max(previous?.highest ?? 0, bot.revision), stale: bot.stale});
  }
  revisions = next;
  return completed;
}

async function poll() {
  if (document.hidden || active) return;
  clearTimeout(timer);
  const controller = new AbortController();
  active = controller;
  const timeout = setTimeout(() => controller.abort(), 5000);
  let candidate;
  let expandedLayout;
  let received = false;
  try {
    const response = await fetch('/state', {signal: controller.signal, cache: 'no-store', credentials: 'omit', redirect: 'error'});
    if (!response.ok) throw new Error('state unavailable');
    candidate = await response.json();
    expandedLayout = present(candidate).expandedLayout; // Validate before replacing the last known good snapshot.
    if (controller.signal.aborted) throw controller.signal.reason;
    received = true;
  } catch {
    if (controller.signal.reason !== 'hidden') {
      failures++;
      connected = false;
      render();
    }
  } finally {
    clearTimeout(timeout);
    active = undefined;
    if (received) {
      const sameSource = snapshot?.mode === candidate.mode && view?.expandedLayout === expandedLayout;
      const completed = observeRevisions(candidate, sameSource);
      snapshot = candidate;
      lastSuccess = new Date().toISOString();
      failures = 0;
      connected = true;
      render(completed, !sameSource);
    }
    if (!document.hidden) {
      const delay = Math.min(60000, 15000 * 2 ** Math.min(failures, 2)) + (failures < 2 ? Math.random() * 1000 : 0);
      timer = setTimeout(poll, resume ? 0 : delay);
    }
    resume = false;
  }
}

document.addEventListener('visibilitychange', () => {
  clearTimeout(timer);
  if (document.hidden) active?.abort('hidden');
  else if (active) resume = true;
  else poll();
});
night?.addEventListener('change', () => { if (snapshot) render(); });
document.querySelector('#detail-close')?.addEventListener('click', () => {
  const trigger = detailTrigger?.isConnected && detailTrigger.getClientRects().length
    ? detailTrigger : rows.get(selectedId)?.trigger;
  selectedId = undefined;
  renderDetails();
  trigger?.focus();
});
if (stage) {
  import('./scene.mjs').then(({createOfficeScene}) => {
    scene = createOfficeScene(stage, selectAgent);
    updateScene([], true);
  }).catch(showSceneFallback);
}
poll();
