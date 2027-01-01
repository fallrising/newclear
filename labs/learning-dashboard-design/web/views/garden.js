import { card, icon, sparkline, mascot } from '../ui.js';

let gardenMode = 'volume';
let selectedDate = '';
let expandedCourse = '';
let seedFormOpen = false;
let seedName = '';

export function resetGarden() {
  gardenMode = 'volume';
  selectedDate = '';
  expandedCourse = '';
  seedFormOpen = false;
  seedName = '';
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const hourText = minutes => (minutes / 60).toFixed(1);
const monthDay = date => date ? `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8, 10))} 日` : '尚無日期';

function dailyFor(data, state) {
  const courseId = state.course || 'all';
  return (data.daily || []).map(day => ({
    ...day,
    minutes: courseId === 'all' ? Number(day.minutes || 0) : Number(day.byCourse?.[courseId] || 0),
  }));
}

function getSelected(days, data) {
  return days.find(day => day.date === selectedDate) || days.find(day => day.date === data.now) || days.at(-1) || { date: '', minutes: 0, holiday: false };
}

function voxelFigure(days, selected, now) {
  const maximum = Math.max(1, ...days.map(day => day.minutes));
  const rows = 7;
  const columns = Math.max(1, Math.ceil(days.length / rows));
  const width = 27.8;
  const depth = 16.05;
  const originX = 210;
  const originY = 100;
  const topW = 25.1;
  const topH = 14.5;
  const peak = days.reduce((best, day) => day.minutes > (best?.minutes || 0) ? day : best, null);
  const tiles = days.map((day, index) => {
    const column = Math.floor(index / rows);
    const row = index % rows;
    const x = originX + (column - row) * width;
    const y = originY + (column + row) * depth;
    const height = gardenMode === 'flat' ? (day.minutes > 0 ? 6 : 0) : (day.minutes > 0 ? 9 + (day.minutes / maximum) * 80 : 0);
    const top = `${x},${y - height} ${x + topW},${y + topH - height} ${x},${y + topH * 2 - height} ${x - topW},${y + topH - height}`;
    const left = `${x - topW},${y + topH - height} ${x},${y + topH * 2 - height} ${x},${y + topH * 2} ${x - topW},${y + topH}`;
    const right = `${x},${y + topH * 2 - height} ${x + topW},${y + topH - height} ${x + topW},${y + topH} ${x},${y + topH * 2}`;
    const intensity = day.minutes / maximum;
    const topColor = day.minutes === 0 ? 'url(#garden-hatch)' : intensity > .75 ? '#6c61cc' : intensity > .45 ? '#9288dd' : '#beb7ed';
    const current = day.date === now;
    const selectedClass = day.date === selected.date ? ' is-selected' : '';
    const label = `${monthDay(day.date)}，${day.minutes} 分鐘${day.holiday ? '，假期' : ''}${current ? '，今天' : ''}`;
    return { order: column + row, column, markup: `<g class="garden-voxel${selectedClass}" role="button" tabindex="${selectedClass ? '0' : '-1'}" data-garden-day="${escapeHtml(day.date)}" data-garden-index="${index}" aria-label="${escapeHtml(label)}" aria-pressed="${!!selectedClass}">
      <title>${escapeHtml(label)}</title>
      ${height ? `<polygon class="voxel-face" points="${left}" fill="#a69dda"/><polygon class="voxel-face" points="${right}" fill="#8176bd"/>` : ''}
      <polygon class="voxel-top" points="${top}" fill="${topColor}" stroke="#e7e2ed" stroke-width="1.2"/>
      ${current ? `<path d="M ${x - 3.5} ${y + topH - height - 2} l 3.5 -2 l 3.5 2 l -3.5 2 z" fill="var(--red)" class="garden-now-marker"/>` : ''}
    </g>` };
  }).sort((a, b) => a.order - b.order || a.column - b.column).map(tile => tile.markup).join('');
  const finalX = originX + (columns - 1) * width;
  const finalY = originY + (columns - 1) * depth;
  return `<div class="garden-scene" data-hero="true">
    <svg class="garden-isometric" viewBox="0 0 610 425" role="group" aria-label="${days.length} 天學習體素熱力圖；左右鍵移動一週，上下鍵移動一天。柱高與深淺表示投入分鐘。">
      <defs>
        <pattern id="garden-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="5" height="5" fill="#e6e2e4"/><line x1="0" y1="0" x2="0" y2="5" stroke="#c9c4ce" stroke-width="1.2"/></pattern>
        <filter id="garden-shadow" x="-20%" y="-30%" width="150%" height="180%"><feGaussianBlur stdDeviation="7"/></filter>
      </defs>
      <path d="M 210 117 L ${finalX + 25} ${finalY + 31} L ${finalX - 168} ${finalY + 141} L 16 227 Z" fill="#4c4269" opacity=".07" filter="url(#garden-shadow)"/>
      ${tiles}
      <text x="50" y="245" class="garden-axis-note">10 月</text>
      <text x="${finalX - 133}" y="${Math.min(417, finalY + 144)}" class="garden-axis-note">12 月</text>
    </svg>
    ${peak ? `<span class="garden-peak">峰值 <b>${peak.minutes} min</b></span>` : ''}
  </div>`;
}

function gardenCard(data, state, days) {
  const selected = getSelected(days, data);
  const average = days.length ? Math.round(days.reduce((sum, day) => sum + day.minutes, 0) / days.length) : 0;
  const isNow = selected.date === data.now;
  return card({
    id: 'garden-volume',
    icon: icon('grid'),
    title: '時間長成的樣子',
    subtitle: '一塊土地，是一天的投入',
    meta: '12 WEEKS',
    className: 'garden-volume',
    body: `<div class="garden-toolbar"><p>每一分鐘，都算數。</p><div class="garden-view-toggle" role="group" aria-label="熱力圖顯示方式"><button type="button" data-garden-mode="volume" aria-pressed="${gardenMode === 'volume'}" class="${gardenMode === 'volume' ? 'selected' : ''}">體素</button><button type="button" data-garden-mode="flat" aria-pressed="${gardenMode === 'flat'}" class="${gardenMode === 'flat' ? 'selected' : ''}">平面</button></div></div>
      ${voxelFigure(days, selected, data.now)}
      <div class="garden-selection" aria-live="polite"><span class="garden-selection-date">${isNow ? '<span class="now">今天</span>' : '<span class="garden-date-symbol" aria-hidden="true">◇</span>'} ${monthDay(selected.date)}</span><span class="garden-selected-amount"><b>${selected.minutes}</b> min <span>${selected.holiday ? '假期' : selected.minutes ? '好奇心留下的痕跡' : '留白，也是一種節奏'}</span></span></div>
      <div class="garden-legend"><span class="garden-legend-pair"><i class="garden-legend-empty" aria-hidden="true"></i> 已過的留白</span><span class="garden-legend-pair"><i class="garden-legend-low" aria-hidden="true"></i><i class="garden-legend-high" aria-hidden="true"></i> 少 → 多</span><span class="garden-average">日均 ${average} min · 點選查看</span></div>`,
  });
}

function totalCard(data, state, days) {
  const total = days.reduce((sum, day) => sum + day.minutes, 0);
  const studyDays = days.filter(day => day.minutes > 0).length;
  let streak = 0;
  for (let index = days.length - 1; index >= 0 && days[index].minutes > 0; index--) streak++;
  const recent = days.slice(-7).reduce((sum, day) => sum + day.minutes, 0);
  const previous = days.slice(-14, -7).reduce((sum, day) => sum + day.minutes, 0);
  const increase = previous ? Math.round((recent - previous) / previous * 100) : null;
  const selectedCourse = data.courses.find(course => course.id === state.course);
  return card({
    id: 'garden-total',
    icon: icon('clock'),
    title: '累積，會說話',
    subtitle: selectedCourse ? selectedCourse.name : '從第一天，到今天',
    meta: 'TOTAL',
    className: 'garden-total',
    body: `<span class="garden-total-kicker">你留給學習的時間</span>
      <div class="garden-big-total" data-hero="true"><strong class="pixel-number">${hourText(total)}</strong><span>小時</span></div>
      <div class="garden-gain-line">${increase !== null && increase > 0 ? `<span class="gain">+${increase}%</span><span>近 7 天比前 7 天</span>` : `<span class="garden-neutral-change">近 7 天 ${hourText(recent)} 小時</span>`}</div>
      <div class="garden-small-stats"><div><span class="garden-stat-value">${studyDays}<small> / ${days.length}</small></span><span>有投入的日子</span></div><div><span class="garden-stat-value">${streak}<small> 天</small></span><span>連續學習中</span></div></div>
      <p class="garden-total-note">不用每天很多。<br>只要一次，再一次。</p>`,
  });
}

function coursesCard(data, state) {
  const courses = state.course && state.course !== 'all' ? data.courses.filter(course => course.id === state.course) : data.courses;
  return card({
    id: 'garden-courses',
    icon: icon('branch'),
    title: '知識，正在分枝',
    subtitle: '不同的方向，同一份好奇心',
    meta: `${courses.length} PATHS`,
    className: 'garden-courses',
    body: `<div class="garden-course-map" data-hero="true">${courses.map(course => {
      const percentage = Math.round(course.completed / course.total * 100);
      return `<div class="garden-course-item"><button type="button" class="garden-course-button" data-garden-course="${escapeHtml(course.id)}" aria-expanded="${expandedCourse === course.id}"><span class="garden-course-name"><span class="garden-course-token ${escapeHtml(course.color)}" aria-hidden="true">${icon('book')}</span><strong>${escapeHtml(course.name)}</strong><span class="garden-course-spark">${sparkline(course.spark || [1, 2, 1, 3, 2, 4, 5])}</span></span><span class="garden-course-progress-label">${course.completed}<span> / ${course.total} 章</span></span><span class="garden-course-track" role="progressbar" aria-label="${escapeHtml(course.name)}完成進度" aria-valuenow="${percentage}" aria-valuemin="0" aria-valuemax="100"><span style="width:${percentage}%"></span></span></button>${expandedCourse === course.id ? `<div class="garden-course-detail">已完成 ${percentage}%<span>近 7 天 ${course.minutes} 分鐘</span>${Number.isFinite(course.delta) && course.delta > 0 ? `<span class="gain">+${course.delta}% 專注時間</span>` : `<span>專注時間${Number.isFinite(course.delta) ? ` ${course.delta}%` : '尚無比較基準'}</span>`}</div>` : ''}</div>`;
    }).join('')}</div><p class="garden-course-hint">點選一條路徑，看看最近的進展。</p>`,
  });
}

function seedCard() {
  const ground = `<svg class="garden-seed-ground" viewBox="0 0 260 120" aria-hidden="true"><path d="M 65 28 l 35 -20 l 35 20 l -35 20 z M 142 28 l 35 -20 l 35 20 l -35 20 z M 26 53 l 35 -20 l 35 20 l -35 20 z M 104 53 l 35 -20 l 35 20 l -35 20 z M 65 78 l 35 -20 l 35 20 l -35 20 z M 143 78 l 35 -20 l 35 20 l -35 20 z" fill="#ddd8df"/>${seedName ? '<path d="M 104 53 l 35 20 v -38 l -35 -20 z" fill="#a69dda"/><path d="M 139 73 l 35 -20 v -38 l -35 20 z" fill="#8176bd"/><path d="M 104 15 l 35 -20 l 35 20 l -35 20 z" fill="#9288dd"/>' : ''}</svg>`;
  return card({
    id: 'garden-seed',
    icon: icon('leaf'),
    title: '留一塊，給好奇心',
    subtitle: seedName ? '新的開始，已經有了名字' : '下一個目標，還沒被命名',
    meta: seedName ? 'NEW SEED' : 'OPEN SPACE',
    className: 'garden-seed',
    body: `<div class="garden-seed-scene" data-hero="true">${ground}<span class="garden-mascot">${mascot(100)}</span></div>
      ${seedName ? `<p class="garden-seed-name">${escapeHtml(seedName)}</p><button type="button" class="quiet garden-seed-reset" data-garden-clear>重新留白</button>` : seedFormOpen ? `<form class="garden-seed-form"><label for="garden-seed-input">給目標取個名字</label><div><input id="garden-seed-input" name="goal" maxlength="40" required placeholder="例如：完成 Raft 小實驗" autocomplete="off"><button class="primary" type="submit" aria-label="儲存新目標">種下</button></div></form>` : `<p class="garden-seed-copy">這裡還空著。<br>想學的新事物，都有位置。</p><button type="button" class="quiet garden-seed-add" data-garden-add>${icon('plus')} 種下一個目標</button>`}`,
  });
}

export function renderGarden(data, state = {}) {
  const days = dailyFor(data, state);
  return `<section class="garden-demo" aria-label="累積花園示範">${gardenCard(data, state, days)}${totalCard(data, state, days)}${coursesCard(data, state)}${seedCard()}</section>`;
}

export function bindGarden(root, context) {
  const { data, state, toast = () => {} } = context;
  const refresh = (focusSelector) => {
    root.innerHTML = renderGarden(data, state);
    bindGarden(root, context);
    if (focusSelector) root.querySelector(focusSelector)?.focus({ preventScroll: true });
  };
  root.querySelectorAll('[data-garden-mode]').forEach(button => button.addEventListener('click', () => {
    gardenMode = button.dataset.gardenMode;
    refresh(`[data-garden-mode="${gardenMode}"]`);
  }));
  const days = dailyFor(data, state);
  root.querySelectorAll('[data-garden-day]').forEach(tile => {
    const select = (date) => {
      selectedDate = date;
      refresh(`[data-garden-day="${date}"]`);
    };
    tile.addEventListener('click', () => select(tile.dataset.gardenDay));
    tile.addEventListener('keydown', event => {
      const index = Number(tile.dataset.gardenIndex);
      const steps = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 };
      if (Object.prototype.hasOwnProperty.call(steps, event.key)) {
        event.preventDefault();
        const nextIndex = Math.max(0, Math.min(days.length - 1, index + steps[event.key]));
        select(days[nextIndex].date);
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        select(tile.dataset.gardenDay);
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        select(event.key === 'Home' ? days[0].date : days.at(-1).date);
      }
    });
  });
  root.querySelectorAll('[data-garden-course]').forEach(button => button.addEventListener('click', () => {
    expandedCourse = expandedCourse === button.dataset.gardenCourse ? '' : button.dataset.gardenCourse;
    refresh(`[data-garden-course="${button.dataset.gardenCourse}"]`);
  }));
  root.querySelector('[data-garden-add]')?.addEventListener('click', () => {
    seedFormOpen = true;
    refresh('#garden-seed-input');
  });
  root.querySelector('.garden-seed-form')?.addEventListener('submit', event => {
    event.preventDefault();
    const input = root.querySelector('#garden-seed-input');
    const value = input.value.trim();
    if (!value) { input.focus(); return; }
    seedName = value.slice(0, 40);
    seedFormOpen = false;
    refresh('[data-garden-clear]');
    toast('新的目標已種下；只保留在這次示範中。');
  });
  root.querySelector('[data-garden-clear]')?.addEventListener('click', () => {
    seedName = '';
    seedFormOpen = false;
    refresh('[data-garden-add]');
  });
}
