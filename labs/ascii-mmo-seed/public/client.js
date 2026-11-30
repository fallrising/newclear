import { camp, compass } from './compass.js';
const $ = (id) => document.getElementById(id);
const role = document.body.dataset.role || 'a';
const state = {
  ws: null,
  self: null,
  token: localStorage.getItem(`ascii-mmo:${role}:token`) || '',
  joinId: localStorage.getItem(`ascii-mmo:${role}:joinId`) || crypto.randomUUID() + '-' + crypto.randomUUID(),
  seq: Number(localStorage.getItem(`ascii-mmo:${role}:seq`) || '1'),
  homeBearing: false,
  pending: loadPending(),
  unknown: new Set(),
  querying: new Set(),
  snapshot: null,
};
localStorage.setItem(`ascii-mmo:${role}:joinId`, state.joinId);

function room() { return $('room').value || 'default'; }
function name() { return $('name').value || `Adventurer ${role.toUpperCase()}`; }
function log(line) {
  $('log').textContent = `${new Date().toLocaleTimeString()} ${line}\n` + $('log').textContent.slice(0, 8000);
}
function connect(useResume = false) {
  if (useResume && !state.token) return;
  if (!useResume && state.pending.size && !confirm('重新 Join 會捨棄本機待確認紀錄，不會撤銷已提交的操作。要查回執請用 Resume。')) return;
  state.unknown.clear(); state.querying.clear();
  if (state.ws) state.ws.close();
  state.self = null;
  state.snapshot = null;
  $('receipt').textContent = '';
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  state.ws = ws;
  ws.onopen = () => {
    if (ws !== state.ws) return;
    log('ws open');
    if (useResume && state.token) sendRaw({ v: 1, type: 'resume', token: state.token });
    else sendRaw({ v: 1, type: 'join', room: room(), joinId: state.joinId, name: name() });
  };
  ws.onclose = (ev) => {
    if (ws !== state.ws) return;
    state.self = null;
    log(`ws close ${ev.code} ${ev.reason || ''}`);
    if (ev.code === 4001) { state.pending.clear(); savePending(); state.token = ''; localStorage.removeItem(`ascii-mmo:${role}:token`); }
    render();
  };
  ws.onerror = () => log('ws error');
  ws.onmessage = (ev) => { if (ws === state.ws) handle(JSON.parse(ev.data), useResume); };
  render();
}
function sendRaw(obj) { state.ws?.send(JSON.stringify(obj)); }
function handle(msg, resumed) {
  log(`<= ${redact(JSON.stringify(msg))}`);
  if (msg.type === 'welcome') {
    if (!resumed) { state.pending.clear(); savePending(); }
    state.self = msg.selfActorId;
    state.token = msg.token;
    localStorage.setItem(`ascii-mmo:${role}:token`, state.token);
    state.snapshot = msg.snapshot;
    if (resumed) for (const command of state.pending.values()) {
      if (command.kind === 'giveHerb') {
        state.querying.add(command.id);
        sendRaw({v:1,type:'checkDelivery',command});
      }
    }
  } else if (msg.type === 'snapshot') {
    if (!state.snapshot || msg.rev >= state.snapshot.rev) state.snapshot = msg;
  } else if (msg.type === 'deliveryUnknown') {
    if (!state.querying.delete(msg.id) || state.pending.get(msg.id)?.kind !== 'giveHerb') return;
    state.unknown.add(msg.id);
    $('receipt').textContent = '未找到交付回執；尚未重送。';
  } else if (msg.type === 'ack') {
    state.querying.delete(msg.id); state.unknown.delete(msg.id);
    const original = state.pending.get(msg.id);
    if (original?.kind === 'giveHerb') $('receipt').textContent = `已確認：${original.args.targetId} 已收到 1 份藥草（rev ${msg.rev}）。`;
    state.pending.delete(msg.id);
    savePending();
  } else if (msg.type === 'reject') {
    state.querying.delete(msg.id); state.unknown.delete(msg.id);
    if (state.pending.get(msg.id)?.kind === 'giveHerb') $('receipt').textContent = `交付未確認：${msg.reason}`;
    else $('receipt').textContent = `操作未完成：${msg.reason === 'BLOCKED' ? '前方無法通行' : msg.reason}`;
    if (msg.reason !== 'INVALID_TOKEN') state.pending.delete(msg.id);
    savePending();
  }
  render();
}
function cmd(kind, args = {}) {
  if (!state.self || state.ws?.readyState !== WebSocket.OPEN) return;
  if (kind === 'giveHerb' && [...state.pending.values()].some(msg=>msg.kind===kind)) return;
  const id = `${role}-${Date.now().toString(36)}-${state.seq++}`;
  localStorage.setItem(`ascii-mmo:${role}:seq`, String(state.seq));
  const msg = { v: 1, type: 'cmd', id, kind, args };
  if (kind === 'giveHerb') $('receipt').textContent = '等待交付確認；若斷線，Resume 會查詢結果。';
  state.pending.set(id, msg);
  savePending();
  log(`=> ${JSON.stringify(msg)}`);
  sendRaw(msg);
  render();
}
function savePending() {
  localStorage.setItem(`ascii-mmo:${role}:pending`, JSON.stringify([...state.pending.values()]));
}
function loadPending() {
  try {
    const rows = JSON.parse(localStorage.getItem(`ascii-mmo:${role}:pending`) || '[]');
    return new Map(rows.map((msg) => [msg.id, msg]));
  } catch {
    return new Map();
  }
}
function resendFirst() {
  const first = [...state.pending.values()].find(msg => msg.kind !== 'giveHerb');
  if (!first) return log('no pending command');
  log(`=> resend ${JSON.stringify(first)}`);
  sendRaw(first);
}
async function resetRoom() {
  const key = $('resetKey').value || prompt('reset key', 'local-reset') || '';
  $('resetKey').value = key;
  const res = await fetch(`/admin/reset?room=${encodeURIComponent(room())}`, { method: 'POST', headers: { 'x-reset-key': key } });
  log(`reset ${res.status}: ${await res.text()}`);
}
function render() {
  const online = Boolean(state.self && state.ws?.readyState === WebSocket.OPEN);
  $('controls').disabled = !online;
  const id = [...state.unknown].find(key => state.pending.has(key));
  const packet = state.pending.get(id);
  $('pouch').hidden = !online || !packet;
  if (packet) $('pouchLabel').textContent = `[!] 待確認交付 #${id} → ${packet.args.targetId} · 藥草 ×1`;
  $('resend').disabled = ![...state.pending.values()].some(msg => msg.kind !== 'giveHerb');
  $('disconnect').disabled = !online;
  $('resume').disabled = !state.token || online;
  $('status').textContent = `${online ? '已連線' : '未連線（登入或 Resume 後可操作）'} role=${role} self=${state.self || '-'} ws=${state.ws?.readyState ?? '-'} token=${state.token ? '(saved)' : '-'} pending=${state.pending.size}`;
  $('joinId').textContent = state.joinId.slice(0, 8) + '…';
  const snap = state.snapshot;
  $('snapshot').textContent = snap ? JSON.stringify(snap, null, 2) : '(no snapshot)';
  renderObjectives(snap);
  renderTargets(snap);
  $('chat').textContent = snap?.chat.map(line => `${line.actorId}: ${line.text}`).join('\n') || '尚無訊息';
  const recipient = $('recipient');
  const selected = recipient.value;
  const self = currentPlayer(snap);
  $('pack').textContent = self ? `HP ${self.hp} · 藥草 ${self.inventory.herb} · 石材 ${self.inventory.stone} · 凝膠 ${self.inventory.slimeGel} · 藥水 ${self.inventory.potion}` : '尚未加入';
  const nearby = (snap?.players || []).filter(p => self && p.id !== self.id && adjacentOrSame(p,self));
  recipient.replaceChildren(...nearby.map(p => new Option(`${p.id} ${p.name}`, p.id)));
  if (nearby.some(p => p.id === selected)) recipient.value = selected;
  setActionState('giveHerb', Boolean(![...state.pending.values()].some(msg=>msg.kind==='giveHerb') && self?.inventory.herb && nearby.length && state.ws?.readyState === WebSocket.OPEN), '需要藥草且附近有隊友');
  renderGrid(snap);
  renderControls(snap);
}
function renderObjectives(snap) {
  const self = currentPlayer(snap);
  $('objectives').innerHTML = [
    objective('@', Boolean(self), 'Join', self ? `${self.id} ${self.name}` : 'Join the room'),
    objective('♣', Boolean(self?.inventory?.herb), 'Herb', self?.inventory?.herb ? `herb ${self.inventory.herb}` : 'Gather herb'),
    objective('s', Boolean(self?.inventory?.slimeGel), 'Slime gel', self?.inventory?.slimeGel ? `gel ${self.inventory.slimeGel}` : 'Defeat slime'),
    objective('!', Boolean(self?.inventory?.potion), 'Potion', self?.inventory?.potion ? `potion ${self.inventory.potion}` : 'Craft at campfire'),
  ].join('');
}
function objective(icon, done, label, title) {
  return `<span class="objective ${done ? 'done' : ''}" title="${escapeHtml(title)}"><span class="glyph">${escapeHtml(icon)}</span><b>${escapeHtml(label)}</b></span>`;
}
function renderTargets(snap) {
  const select = $('target');
  const selected = select.value;
  const self = currentPlayer(snap);
  const options = [];
  for (const node of snap?.resources || []) {
    if (node.state === 'available') options.push({ id: node.id, label: `${resourceGlyph(node.kind)} ${node.id}${self && adjacent(self, node) ? ' *' : ''}` });
  }
  for (const monster of snap?.monsters || []) {
    if (monster.state === 'alive') options.push({ id: monster.id, label: `s ${monster.id} hp:${monster.hp}${self && adjacentOrSame(self, monster) ? ' *' : ''}` });
  }
  select.innerHTML = options.map((option) => `<option value="${escapeHtml(option.id)}">${escapeHtml(option.label)}</option>`).join('');
  if (options.some((option) => option.id === selected)) select.value = selected;
}
function renderGrid(snap) {
  const grid = $('grid');
  grid.innerHTML = '';
  const width = snap?.width || 32;
  const height = snap?.height || 18;
  grid.style.gridTemplateColumns = `repeat(${width}, minmax(18px, 1fr))`;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const cell = document.createElement('div');
    cell.className = `cell ${terrainClass(x, y)}`;
    cell.title = `${x},${y}`;
    cell.textContent = terrainGlyph(x, y);

    const resource = snap?.resources?.find((node) => node.x === x && node.y === y && node.state === 'available');
    if (resource) {
      cell.classList.add('resource');
      cell.textContent = resourceGlyph(resource.kind);
      cell.title += ` ${resource.id}`;
    }
    const monster = snap?.monsters?.find((candidate) => candidate.x === x && candidate.y === y && candidate.state === 'alive');
    if (monster) {
      cell.classList.add('monster');
      cell.textContent = 's';
      cell.title += ` ${monster.id} hp:${monster.hp}`;
    }
    const here = snap?.players?.filter((player) => player.x === x && player.y === y) || [];
    if (here.length) {
      cell.classList.add('hasPlayer');
      cell.textContent = here.some((player) => player.id === state.self) ? '@' : '&';
      cell.title += ` ${here.map((player) => `${player.id}/${player.name}`).join(' ')}`;
    }
    if (x === camp.x && y === camp.y) {
      cell.classList.add('campfire');
      if (!here.length) cell.textContent = '▲';
      cell.title += ' campfire';
      if (state.self && state.homeBearing) {
        cell.classList.add('home-pin'); cell.title += ' · 回營目的地';
      }
    }
    grid.appendChild(cell);
  }
}
function terrainClass(x, y) {
  if (x === 16 && y >= 2 && y <= 15 && y !== 9) return 'water';
  if (x === 7 && y === 9) return 'campfire';
  if (x === 4 && y === 9) return 'village';
  return 'grass';
}
function terrainGlyph(x, y) {
  if (x === 16 && y >= 2 && y <= 15 && y !== 9) return '~';
  if (x === 7 && y === 9) return '▲';
  if (x === 4 && y === 9) return '⌂';
  return '.';
}
function resourceGlyph(kind) {
  if (kind === 'tree') return '♣';
  if (kind === 'stone') return '◆';
  return '✿';
}
function renderControls(snap) {
  const self = currentPlayer(snap);
  const target = targetObject(snap, $('target').value);
  $('homeBearing').disabled = !self;
  $('homeBearing').setAttribute('aria-pressed', String(state.homeBearing));
  const bearing = compass(self,target,state.homeBearing);
  if ($('compass').textContent !== bearing) $('compass').textContent = bearing;
  setActionState('gather', Boolean(self && self.hp > 0 && target?.type === 'resource' && target.value.state === 'available' && adjacent(self, target.value)), '選擇鄰接可採集資源');
  setActionState('attack', Boolean(self && self.hp > 0 && target?.type === 'monster' && target.value.state === 'alive' && adjacentOrSame(self, target.value)), '選擇鄰接 slime');
  const patch = snap?.resources.find(n => n.id === 'herb-1');
  const den = snap?.monsters.find(m => m.id === 'slime-1');
  setActionState('rest', Boolean(self?.hp > 0 && adjacentOrSame(self,camp) && patch?.state === 'depleted' && den?.state === 'dead' && !snap.players.some(p=>(p.x===patch.x && p.y===patch.y)||(p.x===den.x && p.y===den.y)) && state.ws?.readyState === WebSocket.OPEN), '在營火旁休整：藥草已採、史萊姆已死，且兩格皆無人');
  setActionState('drinkPotion', Boolean(self && self.hp > 0 && self.hp < 10 && self.inventory.potion > 0 && state.ws?.readyState === WebSocket.OPEN), '受傷時喝一瓶，回復最多 3 HP');
  setActionState('exchangeStone', Boolean(self?.hp > 0 && self.inventory.stone > 0 && adjacentOrSame(self,camp)), '帶一份石材到營火旁換一瓶藥水');
  setActionState('craft', Boolean(self && adjacentOrSame(self, camp) && self.inventory.herb > 0 && self.inventory.slimeGel > 0), '靠近營火且需要 herb + slime gel');
}
function targetObject(snap, id) {
  const resource = snap?.resources?.find((node) => node.id === id);
  if (resource) return { type: 'resource', value: resource };
  const monster = snap?.monsters?.find((node) => node.id === id);
  if (monster) return { type: 'monster', value: monster };
  return null;
}
function setActionState(id, enabled, reason) {
  const button = $(id);
  if (!button) return;
  button.disabled = !enabled;
  button.title = enabled ? '' : reason;
}
function currentPlayer(snap) { return snap?.players?.find((player) => player.id === state.self); }
function adjacent(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1; }
function adjacentOrSame(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1; }
function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function redact(s) { return s.replace(/"token":"[^"]+"/g, '"token":"(redacted)"'); }

$('join').onclick = () => connect(false);
$('disconnect').onclick = () => { state.ws?.close(1000,'away'); render(); };
$('resume').onclick = () => connect(true);
$('reset').onclick = resetRoom;
$('north').onclick = () => cmd('move', { dir: 'N' });
$('south').onclick = () => cmd('move', { dir: 'S' });
$('east').onclick = () => cmd('move', { dir: 'E' });
$('west').onclick = () => cmd('move', { dir: 'W' });
$('gather').onclick = () => cmd('gather', { targetId: $('target').value });
$('attack').onclick = () => cmd('attack', { targetId: $('target').value });
$('giveHerb').onclick = () => cmd('giveHerb', { targetId: $('recipient').value });
$('rest').onclick = () => cmd('rest', {});
$('drinkPotion').onclick = () => cmd('drinkPotion', {});
$('exchangeStone').onclick = () => cmd('exchangeStone');
$('craft').onclick = () => cmd('craft', { recipe: 'potion' });
$('say').onclick = () => {
  const text = $('sayText').value;
  if (text.trim()) cmd('say', { text });
  $('sayText').value = '';
};
$('sayText').onkeydown = (ev) => { if (ev.key === 'Enter') $('say').click(); };
$('homeBearing').onclick = () => { state.homeBearing = !state.homeBearing; renderGrid(state.snapshot); renderControls(state.snapshot); };
$('target').onchange = () => renderControls(state.snapshot);
function resolveDelivery(retry) {
  if (!state.self || state.ws?.readyState !== WebSocket.OPEN) return;
  const id = [...state.unknown].find(key => state.pending.has(key));
  const original = state.pending.get(id);
  if (original?.kind !== 'giveHerb') return;
  state.unknown.delete(id);
  if (retry) {
    $('receipt').textContent = '已重試原交付，等待確認。';
    sendRaw(original);
  } else {
    state.pending.delete(id); savePending();
    $('receipt').textContent = '已捨棄本機待確認紀錄；本次未重送，不會撤銷已提交的操作。';
  }
  render();
}
$('retryDelivery').onclick = () => resolveDelivery(true);
$('discardDelivery').onclick = () => resolveDelivery(false);
$('resend').onclick = resendFirst;
render();
