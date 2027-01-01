import { card, icon, sparkline } from '../ui.js';

const journey = [
  { id: 'read', title: '讀懂概念', date: '12.23', kind: '閱讀', x: 8, y: 29, detail: '讀完 Raft 共識章節，把選舉、任期與日誌複製串成一張圖。' },
  { id: 'experiment', title: '走一條支線', date: '12.25', kind: '實驗', x: 30, y: 66, detail: '在小型實驗裡觀察節點離線。繞一點路，讓抽象概念有了手感。' },
  { id: 'notes', title: '整理成筆記', date: '12.27', kind: '沉澱', x: 49, y: 29, detail: '把實驗結果合回主線，留下可重現的步驟與三個尚待釐清的問題。' },
  { id: 'practice', title: '把理解寫出來', date: '12.30', kind: '今天', x: 72, y: 29, now: true, detail: '今天的下一步：完成日誌複製的最小實作，再用一個失敗案例驗證它。' },
  { id: 'delivery', title: '完成小作品', date: '01.13', kind: '目標', x: 93, y: 29, future: true, detail: '把程式、說明與實驗結果放在一起，交付一個能被別人重現的小作品。' },
];

const milestones = [
  { id: 'concept', title: '核心概念筆記', desc: '把原理說給自己聽', date: '12.27' },
  { id: 'failure', title: '失敗案例實驗', desc: '驗證一次節點離線', date: '01.03' },
  { id: 'prototype', title: '最小可行實作', desc: '讓主流程真的跑通', date: '01.08' },
  { id: 'publish', title: '整理可重現作品', desc: '留下下一次的起點', date: '01.13' },
];

const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

function doneItems(state) {
  return Array.isArray(state.sprintDone) ? state.sprintDone : ['concept'];
}

function deadlineCard(data) {
  const days = Math.max(0, Number.isFinite(Number(data.daysRemaining)) ? Number(data.daysRemaining) : 14);
  const recent = data.daily.slice(-7).reduce((sum, day) => sum + day.byCourse.systems, 0);
  const previous = data.daily.slice(-14, -7).reduce((sum, day) => sum + day.byCourse.systems, 0);
  const increase = previous > 0 ? Math.round((recent - previous) / previous * 100) : null;
  const gainLabel = increase !== null && increase > 0 ? `<span class="gain sprint-gain">+${increase}% <span>近 7 天時數增益</span></span>` : `<span class="sprint-gain">近 7 天 ${recent} 分鐘</span>`;
  return card({
    id: 'sprint-deadline', icon: icon('flag'), title: '目標，不再遙遠',
    subtitle: '分散式系統 · 一個可重現的小作品', meta: 'JAN 13', className: 'sprint-deadline',
    body: `<div class="sprint-countdown-row">
      <div class="sprint-countdown" data-hero="true" aria-label="距離目標還有 ${days} 天"><span class="pixel-number">${days}</span><span class="sprint-day-unit">天<br><small>距離交付</small></span></div>
      <div class="sprint-countdown-note"><span class="sprint-small-title">小步前進，就會抵達。</span><p>先完成今天的一步，<br>再走向下一個里程碑。</p>${gainLabel}</div>
    </div>
    <div class="sprint-time-map" aria-label="截止時間軸：12 月 16 日開始，12 月 30 日今天，1 月 13 日截止">
      <div class="sprint-axis-top"><span>出發</span><span class="now sprint-axis-today">今天</span><span>抵達</span></div>
      <div class="sprint-axis-track"><span class="sprint-axis-past hatched"></span><span class="sprint-axis-future"></span><i class="sprint-axis-marker" aria-hidden="true"></i><i class="sprint-axis-end" aria-hidden="true"></i></div>
      <div class="sprint-axis-bottom"><span>12.16</span><span>12.30</span><span>01.13</span></div>
    </div>
    <div class="sprint-deadline-foot"><span class="sprint-hatch-swatch" aria-hidden="true"></span><span>斜紋是已走過的時間</span><span class="sprint-small-separator">·</span><span>為最後整理留出 2 天</span></div>`,
  });
}

function progressCard(data, state) {
  const courses = state.course && state.course !== 'all' ? data.courses.filter(course => course.id === state.course) : data.courses;
  const completed = courses.reduce((sum, course) => sum + course.completed, 0);
  const total = courses.reduce((sum, course) => sum + course.total, 0);
  const percent = total ? Math.round(completed / total * 100) : 0;
  const circumference = 2 * Math.PI * 70;
  return card({
    id: 'sprint-progress', icon: icon('target'), title: '已經走到這裡',
    subtitle: '每個完成的章節，都算數', meta: 'CHAPTERS', className: 'sprint-progress',
    body: `<div class="sprint-progress-content">
      <div class="sprint-ring" data-hero="true" role="img" aria-label="章節總進度 ${percent}%，已完成 ${completed} 章，共 ${total} 章">
        <svg viewBox="0 0 180 180" aria-hidden="true"><circle class="sprint-ring-track" cx="90" cy="90" r="70"/><circle class="sprint-ring-value" cx="90" cy="90" r="70" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference * (1 - percent / 100)}"/></svg>
        <div class="sprint-ring-label"><strong class="pixel-number">${percent}<small>%</small></strong><span>章節完成度</span></div>
      </div>
      <div class="sprint-course-stack">${courses.map(course => `<div class="sprint-course-line"><div class="sprint-course-name"><span class="sprint-course-dot ${esc(course.color)}" aria-hidden="true"></span><span>${esc(course.name)}</span>${sparkline(course.spark || [1, 2, 2, 3, 4])}</div><div class="sprint-course-bar" role="img" aria-label="${esc(course.name)}已完成 ${course.completed} 章，共 ${course.total} 章"><i style="width:${Math.min(100, course.completed / course.total * 100)}%"></i></div><span class="sprint-course-count">${course.completed} / ${course.total} 章</span></div>`).join('')}</div>
    </div><div class="sprint-progress-foot"><span>${completed} 章已完成</span><span>還有 ${total - completed} 個小小突破</span></div>`,
  });
}

function journeyDetail(event) {
  return `<span class="sprint-detail-kicker ${event.now ? 'now' : ''}">${esc(event.date)} · ${esc(event.kind)}</span><strong>${esc(event.title)}</strong><p>${esc(event.detail)}</p>`;
}

function journeyCard(state) {
  const selected = journey.find(event => event.id === state.sprintCommit) || journey[3];
  return card({
    id: 'sprint-journey', icon: icon('branch'), title: '知識，有自己的來路',
    subtitle: '點一個節點，看看理解如何長出來', meta: 'LEARNING LOG', className: 'sprint-journey',
    body: `<div class="sprint-branch-map" data-hero="true" role="group" aria-label="學習歷程，點選節點查看詳情">
      <svg class="sprint-branch-lines" viewBox="0 0 1000 210" preserveAspectRatio="none" aria-hidden="true"><path class="sprint-branch-past" d="M80 61 H720"/><path class="sprint-branch-path" d="M80 61 C160 61 170 139 300 139 S400 61 490 61"/><path class="sprint-branch-future" d="M720 61 H930"/></svg>
      ${journey.map(event => `<button class="sprint-commit${event.now ? ' is-now' : ''}${event.future ? ' is-future' : ''}${selected.id === event.id ? ' is-selected' : ''}" style="--node-x:${event.x}%;--node-y:${event.y}%" data-commit="${event.id}" aria-label="${esc(event.date)} ${esc(event.title)}：${esc(event.kind)}" aria-pressed="${selected.id === event.id}"><span class="sprint-commit-dot" aria-hidden="true">${event.future ? '' : icon('check')}</span><span class="sprint-commit-copy"><span class="sprint-commit-date${event.now ? ' now' : ''}">${esc(event.date)}${event.now ? ' 今天' : ''}</span><strong>${esc(event.title)}</strong></span></button>`).join('')}
    </div><div class="sprint-journey-detail" aria-live="polite">${journeyDetail(selected)}</div>`,
  });
}

function milestoneCard(state) {
  const done = doneItems(state);
  return card({
    id: 'sprint-milestones', icon: icon('check'), title: '下一步，很具體',
    subtitle: '把大目標拆成四個落點', meta: `${done.length} / 4`, className: 'sprint-milestones',
    body: `<div class="sprint-milestone-list" data-hero="true" role="group" aria-label="四個可勾選的學習里程碑">${milestones.map((milestone, i) => `<label class="sprint-milestone${done.includes(milestone.id) ? ' is-done' : ''}"><input type="checkbox" data-milestone="${milestone.id}" ${done.includes(milestone.id) ? 'checked' : ''}><span class="sprint-check-box" aria-hidden="true">${icon('check')}</span><span class="sprint-milestone-copy"><strong>${esc(milestone.title)}</strong><span>${esc(milestone.desc)}</span></span><time>${milestone.date}</time></label>`).join('')}</div>
    <div class="sprint-milestone-note"><span class="sprint-note-line" aria-hidden="true"></span><p>進度可以慢，<br>下一步要清楚。</p></div>`,
  });
}

export function renderSprint(data, state) {
  return `<section class="sprint-grid" aria-label="目標航線儀表板">${deadlineCard(data)}${progressCard(data, state)}${journeyCard(state)}${milestoneCard(state)}</section>`;
}

export function bindSprint(root, { state, update, toast }) {
  root.querySelectorAll('[data-commit]').forEach(button => {
    button.addEventListener('click', () => {
      const event = journey.find(item => item.id === button.dataset.commit);
      if (!event) return;
      state.sprintCommit = event.id;
      root.querySelectorAll('[data-commit]').forEach(node => {
        const selected = node.dataset.commit === event.id;
        node.classList.toggle('is-selected', selected);
        node.setAttribute('aria-pressed', String(selected));
      });
      const detail = root.querySelector('.sprint-journey-detail');
      if (detail) detail.innerHTML = journeyDetail(event);
    });
  });
  root.querySelectorAll('[data-milestone]').forEach(input => {
    input.addEventListener('change', () => {
      const next = new Set(doneItems(state));
      if (input.checked) next.add(input.dataset.milestone);
      else next.delete(input.dataset.milestone);
      const sprintDone = [...next];
      state.sprintDone = sprintDone;
      input.closest('.sprint-milestone')?.classList.toggle('is-done', input.checked);
      const meta = root.querySelector('#sprint-milestones .meta');
      if (meta) meta.textContent = `${sprintDone.length} / 4`;
      if (typeof update === 'function') update({ sprintDone });
      if (typeof toast === 'function') toast(input.checked ? '已記下這一步。理解又多了一點。' : '已重新開啟這個里程碑。');
    });
  });
}
