import { adapters, resolveRoute } from './registry.js';
import { Experiment } from './engine.js';

const $ = (id) => document.getElementById(id);
const svgNS = 'http://www.w3.org/2000/svg';
const statusLabels = { healthy: '正常', busy: '處理中', warning: '需注意', offline: '離線' };
let experiment;
let selectedNode;
let timer = null;
let flat = false;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(svgNS, tag);
  Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
  if (text !== undefined) node.textContent = text;
  return node;
}
const short = (value, max = 24) => {
  const chars = Array.from(String(value));
  return chars.length > max ? chars.slice(0, max - 1).join('') + '…' : chars.join('');
};
const format = (value) => typeof value === 'string' ? value : JSON.stringify(value);

function showError(error) {
  $('error').textContent = error.message || String(error);
  $('error').hidden = false;
}
function stop() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  $('play').textContent = '▶ 播放情境';
}
function run(action, follow = true) {
  try {
    $('error').hidden = true;
    action();
    if (follow) selectedNode = experiment.current.event?.focus[0] || selectedNode;
    render();
    return true;
  } catch (error) {
    stop();
    showError(error);
    return false;
  }
}

function loadRoute() {
  stop();
  let route;
  let routeError;
  try { route = resolveRoute(location.hash); } catch (error) {
    routeError = error;
    route = resolveRoute('');
  }
  experiment = new Experiment(route.adapter, route.scenario.id);
  selectedNode = route.adapter.view(experiment.current.state).nodes[0].id;
  document.documentElement.style.setProperty('--accent', route.adapter.accent);
  document.title = `${route.adapter.title} · 中間件觀測室`;
  $('error').hidden = true;
  $('answer').open = false;
  $('scenario').replaceChildren(...route.adapter.scenarios.map((scenario) => {
    const option = element('option', '', scenario.title);
    option.value = scenario.id;
    option.selected = scenario.id === route.scenario.id;
    return option;
  }));
  document.querySelectorAll('.module-link').forEach((link) => {
    if (link.dataset.module === route.adapter.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $('module-title').textContent = route.adapter.title;
  $('module-subtitle').textContent = route.adapter.subtitle;
  $('module-description').textContent = route.adapter.description;
  $('scenario-description').textContent = route.scenario.description;
  $('question').textContent = route.scenario.question;
  $('answer-text').textContent = route.scenario.answer;
  for (const key of ['assumptions', 'limitations']) {
    $(key).replaceChildren(...route.adapter[key].map((line) => element('li', '', line)));
  }
  $('sources').replaceChildren(...route.adapter.sources.map((source) => {
    const item = element('li');
    const link = element('a', '', source.title);
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    item.append(link);
    return item;
  }));
  $('actions').replaceChildren(...route.adapter.actions.map((action) => {
    const button = element('button', 'action-button', action.label);
    button.dataset.action = action.id;
    button.dataset.kind = action.kind;
    button.title = action.description;
    button.addEventListener('click', () => { stop(); run(() => experiment.act(action.id)); });
    return button;
  }));
  render();
  if (routeError) showError(new Error(`${routeError.message} 目前顯示第一個情境。`));
}

function drawTopology(view, event) {
  const canvas = $('topology');
  const title = svg('title', { id: 'topology-title' }, `${experiment.adapter.title} 元件拓撲`);
  const desc = svg('desc', { id: 'topology-desc' }, '以 Tab 選擇元件，Enter 或空白鍵開啟狀態檢視。');
  const defs = svg('defs');
  const pattern = svg('pattern', { id: 'dots', width: 24, height: 24, patternUnits: 'userSpaceOnUse' });
  pattern.append(svg('circle', { cx: 1, cy: 1, r: 1, class: 'grid-dot' }));
  const marker = svg('marker', { id: 'arrow', markerWidth: 6, markerHeight: 6, refX: 5, refY: 3, orient: 'auto' });
  marker.append(svg('path', { d: 'M0,0 L6,3 L0,6', fill: 'none', stroke: '#8b9d80', 'stroke-width': 1.4 }));
  defs.append(pattern, marker);
  canvas.replaceChildren(title, desc, defs, svg('rect', { width: 1040, height: 540, fill: 'url(#dots)' }));
  const nodeMap = new Map(view.nodes.map((node) => [node.id, node]));
  for (const edge of view.edges) {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const start = horizontal ? [from.x + (dx >= 0 ? 184 : 0), from.y + 70] : [from.x + 92, from.y + (dy >= 0 ? 140 : 0)];
    const end = horizontal ? [to.x + (dx >= 0 ? 0 : 184), to.y + 70] : [to.x + 92, to.y + (dy >= 0 ? 0 : 140)];
    const mx = (start[0] + end[0]) / 2;
    const my = (start[1] + end[1]) / 2;
    const path = horizontal
      ? `M${start} C${mx},${start[1]} ${mx},${end[1]} ${end}`
      : `M${start} C${start[0]},${my} ${end[0]},${my} ${end}`;
    canvas.append(svg('path', { d: path, class: `wire${event?.links.includes(edge.id) ? ' active' : ''}`, 'marker-end': 'url(#arrow)', 'data-edge': edge.id }),
      svg('text', { x: mx, y: my - 8, 'text-anchor': 'middle', class: 'wire-label' }, short(edge.label, 24)));
  }
  for (const node of view.nodes) {
    const group = svg('g', { class: 'rack', transform: `translate(${node.x},${node.y})`, role: 'button', tabindex: 0,
      'aria-label': `${node.label}，${statusLabels[node.status]}，查看狀態`, 'aria-pressed': node.id === selectedNode,
      'data-node': node.id, 'data-status': node.status });
    group.append(svg('title', {}, node.explanation),
      svg('ellipse', { cx: 98, cy: 148, rx: 104, ry: 11, class: 'foot' }),
      svg('path', { d: 'M0,0 L14,-13 L198,-13 L184,0 Z', class: 'cap' }),
      svg('path', { d: 'M184,0 L198,-13 L198,127 L184,140 Z', class: 'side' }),
      svg('rect', { x: 0, y: 0, width: 184, height: 140, rx: 5, class: 'face' }),
      svg('rect', { x: 0, y: 18, width: 3, height: 25, class: 'selection-tag' }),
      svg('circle', { cx: 164, cy: 21, r: 4, class: 'light' }),
      svg('text', { x: 13, y: 23, class: 'rack-title' }, short(node.label, 16)),
      svg('text', { x: 13, y: 40, class: 'rack-role' }, short(node.role, 23)),
      svg('line', { x1: 13, x2: 170, y1: 49, y2: 49, class: 'rack-rule' }));
    node.details.slice(0, 4).forEach((detail, index) => {
      group.append(svg('text', { x: 13, y: 68 + index * 17, class: 'rack-detail' }, short(`${detail.label}  ${detail.value}`, 26)));
    });
    group.append(svg('text', { x: 170, y: 132, 'text-anchor': 'end', class: 'status-text' }, statusLabels[node.status]));
    const select = () => { selectedNode = node.id; render(); document.querySelector(`[data-node="${node.id}"]`)?.focus({ preventScroll: true }); };
    group.addEventListener('click', select);
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(); }
    });
    canvas.append(group);
  }
}

function render() {
  const snapshot = experiment.current;
  const view = experiment.adapter.view(snapshot.state);
  const node = view.nodes.find((item) => item.id === selectedNode) || view.nodes[0];
  selectedNode = node.id;
  $('metrics').replaceChildren(...view.metrics.map((metric) => {
    const item = element('div', 'metric');
    item.append(element('span', '', metric.label), element('strong', '', metric.value));
    return item;
  }));
  drawTopology(view, snapshot.event);
  $('node-name').textContent = node.label;
  $('node-role').textContent = `${node.role} / ${statusLabels[node.status]}`;
  $('node-explanation').textContent = node.explanation;
  $('node-details').replaceChildren(...node.details.map((detail) => {
    const row = element('div');
    row.append(element('dt', '', detail.label), element('dd', '', detail.value));
    return row;
  }));
  $('event-title').textContent = snapshot.event?.title || '等待第一個操作';
  $('event-actor').textContent = snapshot.event?.actor || 'INITIAL STATE';
  $('event-reason').textContent = snapshot.event?.reason || '按「下一步」推進情境，或從自由操作開始。每個結果都會附上原因與狀態差異。';
  $('changes').replaceChildren(...(snapshot.event?.changes || []).map((change) => {
    const box = element('div', 'change');
    const values = element('div', 'change-values');
    const before = element('span', 'before', short(format(change.before), 85));
    before.title = format(change.before);
    const after = element('span', 'after', short(format(change.after), 85));
    after.title = format(change.after);
    values.append(before, element('span', '', '→'), after);
    box.append(element('span', 'change-label', change.field), values);
    return box;
  }));
  if (snapshot.event && !snapshot.event.changes.length) $('changes').append(element('p', 'no-change', '本步未改變模型狀態。'));
  $('model-summary').textContent = view.summary;
  $('step-counter').textContent = `STEP ${String(experiment.cursor).padStart(2, '0')}`;
  $('progress-label').textContent = snapshot.mode === 'guided'
    ? `${snapshot.guideIndex} / ${experiment.scenario.steps.length} STEPS` : `${experiment.cursor} ACTIONS`;
  $('mode-label').textContent = snapshot.mode === 'guided' ? '引導情境' : '自由探索 · 重設可回到引導情境';
  $('step-caption').textContent = snapshot.caption;
  $('back').disabled = experiment.cursor === 0;
  $('step').disabled = !experiment.canStep;
  $('play').disabled = !experiment.canStep;
  if (!experiment.canStep) stop();
  $('raw-state').textContent = JSON.stringify(snapshot.state, null, 2);
  $('timeline').replaceChildren(...experiment.history.map((item, index) => {
    const li = element('li');
    const button = element('button', 'timeline-item');
    button.dataset.index = index;
    button.dataset.level = item.event?.level || 'info';
    if (index === experiment.cursor) button.setAttribute('aria-current', 'step');
    button.append(element('span', '', `${String(index).padStart(2, '0')} / ${item.event?.actor || 'START'}`), element('strong', '', item.event?.title || '初始狀態'));
    button.addEventListener('click', () => {
      stop(); run(() => experiment.seek(index));
      $('timeline').querySelector(`[data-index="${index}"]`)?.focus({ preventScroll: true });
    });
    li.append(button);
    return li;
  }));
  const active = $('timeline').querySelector('[aria-current="step"]');
  if (active) $('timeline').scrollLeft = Math.max(0, active.parentElement.offsetLeft - $('timeline').offsetLeft - 20);
}

$('module-count').textContent = `${adapters.length} MODULES`;
$('modules').replaceChildren(...adapters.map((adapter, index) => {
  const link = element('a', 'module-link');
  link.href = `#${adapter.id}/${adapter.scenarios[0].id}`;
  link.dataset.module = adapter.id;
  const copy = element('span');
  copy.append(element('strong', '', adapter.title), element('small', '', adapter.subtitle));
  link.append(element('span', 'module-number', String(index + 1).padStart(2, '0')), copy, element('span', 'module-arrow', '↗'));
  return link;
}));
$('scenario').addEventListener('change', (event) => { location.hash = `${experiment.adapter.id}/${event.target.value}`; });
document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  $('experiment').focus();
  $('experiment').scrollIntoView({ block: 'start' });
});
$('step').addEventListener('click', () => { stop(); run(() => experiment.step()); });
$('back').addEventListener('click', () => { stop(); run(() => experiment.back()); });
$('reset').addEventListener('click', () => { stop(); run(() => experiment.reset()); });
$('play').addEventListener('click', () => {
  if (timer !== null) { stop(); return; }
  const advanced = run(() => experiment.step());
  if (!advanced || !experiment.canStep) return;
  $('play').textContent = 'Ⅱ 暫停';
  timer = setInterval(() => run(() => experiment.step()), 1600);
});
$('view-toggle').addEventListener('click', () => {
  flat = !flat;
  document.body.classList.toggle('flat', flat);
  $('view-toggle').setAttribute('aria-pressed', String(flat));
  $('view-toggle').textContent = flat ? '切換立體' : '切換平面';
});
$('export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(experiment.exportRecord(), null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = element('a');
  link.href = url;
  link.download = `${experiment.adapter.id}-${experiment.scenario.id}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
window.addEventListener('hashchange', loadRoute);
loadRoute();
