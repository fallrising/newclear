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
  renderGrid(snap);
  const give = $('giveTo');
  const ids = snap?.players?.map(p => p.id).filter(id => id !== state.self) || [];
  give.innerHTML = ids.map(id => `<option value="${id}">${id}</option>`).join('');
}
function renderGrid(snap) {
  const grid = $('grid');
  grid.innerHTML = '';
  for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    let text = '';
    if (x === 2 && y === 1) text = snap?.tree === 'stump' ? ' stump' : ' tree';
    if (x === 4) { text = ' river'; cell.classList.add('river'); }
    if (x === 3 && y === 3) text = ' build';
    if (x === 4 && y === 3) { text = snap?.bridge === 'fixed' ? ' bridge' : ' gap'; cell.classList.toggle('river', snap?.bridge !== 'fixed'); }
    if (x === 7 && y === 3) text = snap?.beacon === 'lit' ? ' beacon*' : ' tower';
    const here = snap?.players?.filter(p => p.x === x && p.y === y).map(p => `${p.id}${p.wood ? ':' + p.wood : ''}`).join(',');
    cell.textContent = `${x},${y}${text}${here ? '\n' + here : ''}`;
    if (here) cell.classList.add('player');
    grid.appendChild(cell);
  }
}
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
$('give').onclick = () => cmd('give', { actorId: $('giveTo').value });
$('resend').onclick = resendFirst;
render();
