const $ = (id) => document.getElementById(id);
const role = document.body.dataset.role || 'a';
const state = {
  ws: null,
  self: null,
  token: localStorage.getItem(`glyph:${role}:token`) || '',
  joinId: localStorage.getItem(`glyph:${role}:joinId`) || crypto.randomUUID() + '-' + crypto.randomUUID(),
  seq: Number(localStorage.getItem(`glyph:${role}:seq`) || '1'),
  pending: loadPending(),
  snapshot: null,
};
localStorage.setItem(`glyph:${role}:joinId`, state.joinId);

function room() { return $('room').value || 'default'; }
function log(line) {
  $('log').textContent = `${new Date().toLocaleTimeString()} ${line}\n` + $('log').textContent.slice(0, 6000);
}
function connect(useResume = false, failpoint = false) {
  if (state.ws) state.ws.close();
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  state.ws = ws;
  ws.onopen = () => {
    log('ws open');
    if (useResume && state.token) sendRaw({ v: 1, type: 'resume', token: state.token });
    else sendRaw({ v: 1, type: 'join', room: room(), joinId: state.joinId, ...(failpoint ? { failpoint: 'after_join_commit_before_welcome' } : {}) });
  };
  ws.onclose = (ev) => {
    log(`ws close ${ev.code} ${ev.reason || ''}`);
    if (ev.code === 4001) { state.pending.clear(); savePending(); }
    render();
  };
  ws.onerror = () => log('ws error');
  ws.onmessage = (ev) => handle(JSON.parse(ev.data));
  render();
}
function sendRaw(obj) { state.ws?.send(JSON.stringify(obj)); }
function handle(msg) {
  log(`<= ${redact(JSON.stringify(msg))}`);
  if (msg.type === 'welcome') {
    state.self = msg.selfActorId;
    state.token = msg.token;
    localStorage.setItem(`glyph:${role}:token`, state.token);
    state.snapshot = msg.snapshot;
  } else if (msg.type === 'snapshot') {
    if (!state.snapshot || msg.rev >= state.snapshot.rev) state.snapshot = msg;
  } else if (msg.type === 'ack') {
    state.pending.delete(msg.id);
    savePending();
  } else if (msg.type === 'reject') {
    if (msg.reason !== 'INVALID_TOKEN') state.pending.delete(msg.id);
    savePending();
  }
  render();
}
function cmd(kind, args = {}) {
  const id = `${role}-${Date.now().toString(36)}-${state.seq++}`;
  localStorage.setItem(`glyph:${role}:seq`, String(state.seq));
  const msg = { v: 1, type: 'cmd', id, kind, args };
  state.pending.set(id, msg);
  savePending();
  log(`=> ${JSON.stringify(msg)}`);
  sendRaw(msg);
  render();
}
function savePending() {
  localStorage.setItem(`glyph:${role}:pending`, JSON.stringify([...state.pending.values()]));
}
function loadPending() {
  try {
    const rows = JSON.parse(localStorage.getItem(`glyph:${role}:pending`) || '[]');
    return new Map(rows.map((msg) => [msg.id, msg]));
  } catch {
    return new Map();
  }
}
function resendFirst() {
  const first = state.pending.values().next().value;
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
  $('status').textContent = `role=${role} self=${state.self || '-'} ws=${state.ws?.readyState ?? '-'} token=${state.token ? '(saved)' : '-'} pending=${state.pending.size}`;
  $('joinId').textContent = state.joinId.slice(0, 8) + '…';
  const snap = state.snapshot;
  $('snapshot').textContent = snap ? JSON.stringify(snap, null, 2) : '(no snapshot)';
  renderObjectives(snap);
  renderGrid(snap);
  const give = $('giveTo');
  const selected = give.value;
  const ids = snap?.players?.map(p => p.id).filter(id => id !== state.self) || [];
  give.innerHTML = ids.map(id => `<option value="${id}">${id}</option>`).join('');
  if (ids.includes(selected)) give.value = selected;
  else if (ids.length) give.value = ids[0];
  renderControls(snap);
}
function renderObjectives(snap) {
  const objectives = $('objectives');
  if (!objectives) return;
  const self = currentPlayer(snap);
  objectives.innerHTML = [
    objective('🌲', snap?.tree === 'stump', '採木', snap?.tree === 'stump' ? '已採完' : '靠近樹採一份木材'),
    objective('🪵', Boolean(self?.wood), '帶木', self?.wood ? `你有 ${self.wood} 木` : '把木材交給修橋者'),
    objective('🌉', snap?.bridge === 'fixed', '修橋', snap?.bridge === 'fixed' ? '橋已修好' : '在施工點花 1 木修橋'),
    objective('🔆', snap?.beacon === 'lit', '點燈', snap?.beacon === 'lit' ? 'beacon 已點亮' : '過橋到塔點亮 beacon'),
  ].join('');
}
function objective(icon, done, label, title) {
  return `<span class="objective ${done ? 'done' : ''}" title="${escapeHtml(title)}"><span>${icon}</span><b>${label}</b></span>`;
}
function renderGrid(snap) {
  const grid = $('grid');
  grid.innerHTML = '';
  for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) {
    const cell = document.createElement('div');
    cell.className = 'cell ground';
    cell.title = `${x},${y}`;
    const label = document.createElement('span');
    label.className = 'coord';
    label.textContent = `${x},${y}`;
    cell.appendChild(label);

    const terrain = terrainAt(x, y, snap);
    if (terrain) {
      cell.classList.add(terrain.kind);
      cell.title += ` ${terrain.title}`;
      const icon = document.createElement('span');
      icon.className = 'terrainIcon';
      icon.textContent = terrain.icon;
      const name = document.createElement('span');
      name.className = 'terrainName';
      name.textContent = terrain.name;
      cell.append(icon, name);
    }

    const here = snap?.players?.filter(p => p.x === x && p.y === y) || [];
    if (here.length) {
      cell.classList.add('hasPlayer');
      const tokens = document.createElement('div');
      tokens.className = 'tokens';
      for (const player of here) tokens.appendChild(playerToken(player));
      cell.appendChild(tokens);
      cell.title += ` ${here.map(p => `${p.id}${p.wood ? ` wood:${p.wood}` : ''}`).join(' ')}`;
    }
    grid.appendChild(cell);
  }
}
function terrainAt(x, y, snap) {
  if (x === 2 && y === 1) return snap?.tree === 'stump'
    ? { kind: 'stumpTile', icon: '🪵', name: 'stump', title: 'stump' }
    : { kind: 'treeTile', icon: '🌲', name: 'tree', title: 'tree' };
  if (x === 3 && y === 3) return { kind: snap?.bridge === 'fixed' ? 'buildTile quiet' : 'buildTile next', icon: '🔨', name: 'build', title: 'build site' };
  if (x === 4 && y === 3) return snap?.bridge === 'fixed'
    ? { kind: 'bridgeTile', icon: '🌉', name: 'bridge', title: 'fixed bridge' }
    : { kind: 'gapTile', icon: '⋯', name: 'gap', title: 'broken bridge gap' };
  if (x === 7 && y === 3) return snap?.beacon === 'lit'
    ? { kind: 'beaconTile', icon: '🔆', name: 'lit', title: 'lit beacon' }
    : { kind: 'towerTile next', icon: '🏮', name: 'tower', title: 'tower' };
  if (x === 4) return { kind: 'riverTile', icon: '', name: '', title: 'river' };
  return null;
}
function playerToken(player) {
  const token = document.createElement('span');
  token.className = `token ${player.id} ${player.id === state.self ? 'self' : ''}`;
  token.title = `${player.id}${player.wood ? ` · wood ${player.wood}` : ''}`;
  token.textContent = player.id;
  if (player.wood) {
    const wood = document.createElement('span');
    wood.className = 'woodBadge';
    wood.textContent = '🪵';
    token.appendChild(wood);
  }
  return token;
}
function renderControls(snap) {
  const self = currentPlayer(snap);
  setActionState('harvest', Boolean(self && snap?.tree === 'standing' && adjacent(self, { x: 2, y: 1 })), '靠在樹四鄰才能採木；全房只產一份');
  setActionState('build', Boolean(self && snap?.bridge === 'broken' && self.x === 3 && self.y === 3 && self.wood > 0), '站在施工點且身上有 1 木才能修橋');
  const recipientId = $('giveTo').value || $('giveTo').options[0]?.value || '';
  const recipient = snap?.players?.find(p => p.id === recipientId);
  setActionState('give', Boolean(self && recipient && self.wood > 0 && adjacentOrSame(self, recipient)), '靠近同伴且身上有木才能交付');
}
function setActionState(id, enabled, reason) {
  const button = $(id);
  if (!button) return;
  button.disabled = !enabled;
  button.title = enabled ? '' : reason;
}
function currentPlayer(snap) { return snap?.players?.find(p => p.id === state.self); }
function adjacent(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1; }
function adjacentOrSame(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1; }
function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function redact(s) { return s.replace(/"token":"[^"]+"/g, '"token":"(redacted)"'); }

$('join').onclick = () => connect(false, false);
$('resume').onclick = () => connect(true, false);
$('joinFail').onclick = () => connect(false, true);
$('reset').onclick = resetRoom;
$('north').onclick = () => cmd('move', { dir: 'N' });
$('south').onclick = () => cmd('move', { dir: 'S' });
$('east').onclick = () => cmd('move', { dir: 'E' });
$('west').onclick = () => cmd('move', { dir: 'W' });
$('harvest').onclick = () => cmd('harvest', {});
$('build').onclick = () => cmd('build', {});
$('give').onclick = () => cmd('give', { actorId: $('giveTo').value || $('giveTo').options[0]?.value || state.snapshot?.players?.find(p => p.id !== state.self)?.id || '' });
$('resend').onclick = resendFirst;
render();
