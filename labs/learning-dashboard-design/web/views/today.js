import {card,icon,sparkline,mascot,formatMinutes} from '../ui.js';
import {rangeStats} from '../data.js';

function focusCard(data,state){
 const stats=rangeStats(state);
 const previous=data.daily.slice(state.range==='month'?-60:-14,state.range==='month'?-30:-7).reduce((s,d)=>s+(state.course==='all'?d.minutes:d.byCourse[state.course]),0);
 const current=stats.values.reduce((s,v)=>s+v,0);
 const delta=previous?Math.round((current-previous)/previous*100):0;
 const avg=stats.average;
 const max=stats.max||1;
 const peakIndex=stats.values.indexOf(Math.max(...stats.values));
 const period=state.range==='month'?'30':'7';
 const selectedCourse=data.courses.find(c=>c.id===state.course);
 return card({id:'today-focus',icon:'clock',title:'把時間，花在成長上',subtitle:`${selectedCourse?.name||'所有課程'} · 近 ${period} 天的專注紀錄`,meta:`LAST ${period} DAYS`,className:'focus-card',body:`
 <div class="focus-top"><div><div class="metric-label">慢慢來，也是在前進。</div><div class="focus-metric" data-hero="true"><span class="pixel-number">${stats.hours.toFixed(1)}</span><span class="metric-unit">小時</span></div><div class="metric-change"><span class="${delta>0?'gain':'pill'}">${delta>0?'+':''}${delta}%</span><span>比前 ${period} 天${delta>0?'更進一步':''}</span></div></div><div class="focus-side"><div class="kpi">有學習的日子<strong>${stats.days}<small> / ${period} 天</small></strong></div><div class="kpi">每天一點點<strong>${Math.round(avg*60)}<small> 分鐘</small></strong></div></div></div>
 <div class="rhythm-head"><span>時間留下的節奏</span><span>點柱體查看當日</span></div>
 <div class="rhythm-chart ${state.range==='month'?'month':''}" role="group" aria-label="每日學習時間，僅標峰值與平均值"><div class="mean-line" style="bottom:${17+(avg/max)*65}px"><span>均值 ${avg.toFixed(1)}h</span></div><div class="rhythm-bars">${stats.entries.map((d,i)=>`<button class="day-bar ${i===peakIndex?'peak':''}" style="height:${Math.max(3,stats.values[i]/60/max*65)}px" data-day-bar="${d.date}" aria-label="${d.date}：${stats.values[i]} 分鐘">${i===peakIndex?`<span class="peak-caption">峰值 ${max.toFixed(1)}h</span>`:''}<span class="bar-label">${d.date.slice(-2)}</span></button>`).join('')}</div></div><p class="chart-detail" id="chart-detail">${stats.entries[0].date.slice(5).replace('-','/')} — 12/30 · 累積每一小段專注</p>`});
}
function calendarCard(data,state){
 const selected=state.selectedDate||data.now;
 const record=data.daily.find(d=>d.date===selected);
 const minutes=record?(state.course==='all'?record.minutes:record.byCourse[state.course]):0;
 let days='<span class="calendar-spacer" aria-hidden="true"></span>';
 for(let day=1;day<=31;day++){
  const date=`2026-12-${String(day).padStart(2,'0')}`;
  const entry=data.daily.find(d=>d.date===date);
  const m=entry?(state.course==='all'?entry.minutes:entry.byCourse[state.course]):0;
  days+=`<button class="${date<data.now?'past ':''}${date===data.now?'today ':''}${date===selected?'selected ':''}${m?'studied ':''}${entry?.holiday?'hatched':''}" data-calendar-date="${date}" aria-pressed="${date===selected}" aria-label="12 月 ${day} 日${date===data.now?'，今天':''}${entry?.holiday?'，假期':''}，${m} 分鐘">${day}</button>`;
 }
 return card({id:'today-calendar',icon:'calendar',title:'今天，在這裡',subtitle:'把日子攤開，一天一步',meta:'DEC 2026',className:'calendar-card',body:`<div class="month-line"><strong>十二月 <span>/ 2026</span></strong><span>MON — SUN</span></div><div class="calendar-weekdays">${['一','二','三','四','五','六','日'].map(s=>`<span>${s}</span>`).join('')}</div><div class="calendar-days" data-hero="true">${days}</div><div class="calendar-summary"><span class="${selected===data.now?'now':''}">${selected===data.now?'<i aria-hidden="true"></i> 今天':selected.slice(5).replace('-','/')}</span><strong>${selected>data.now?'留一點空間給明天':minutes?`${formatMinutes(minutes)} 的累積`:'這天留白，步調由你決定'}</strong></div>`});
}
function tasksCard(data,state){
 const visible=data.tasks.filter(t=>state.course==='all'||t.course===state.course);
 const done=state.tasksDone||[];
 const remaining=visible.filter(t=>!done.includes(t.id)).reduce((s,t)=>s+t.duration,0);
 const tasks=visible.length?visible.map(t=>`<div class="task-row ${done.includes(t.id)?'complete':''}"><button class="task-toggle" data-task="${t.id}" aria-pressed="${done.includes(t.id)}" aria-label="${done.includes(t.id)?'重新開啟':'完成'}：${t.title}">${done.includes(t.id)?icon('check'):''}</button><div><p class="task-title">${t.title}</p><p class="task-detail">${t.detail}</p></div><span class="task-duration">${t.duration} min</span></div>`).join(''):'<p class="task-empty caption">這門課今天沒有待辦。<br>留一段時間，回看已學會的東西。</p>';
 return card({id:'today-tasks',icon:'target',title:'下一小步',subtitle:visible.length?`今天，專心做好 ${visible.length} 件事`:'今天沒有待辦，給自己一點留白',meta:'TODAY',className:'tasks-card',body:`<div class="tasks-summary" data-hero="true"><span class="pixel-number">${remaining}</span><span class="caption">分鐘<br>${remaining?'留給今天的自己':'今天的待辦已留白'}</span></div>${tasks}<div class="tasks-bottom"><button class="primary" id="focus-button">${icon(state.timerRunning?'pause':'play')}<span>${state.timerRunning?'暫停專注':state.timerRemaining===0?'再專注 25 分鐘':state.timerStarted?'繼續專注':'專注 25 分鐘'}</span></button><span class="session-status" id="session-status">${state.timerRunning?'專注進行中':state.timerStarted?'已暫停':'從一小段開始'}</span></div>`});
}
function coursesCard(data,state){
 const list=data.courses.filter(c=>state.course==='all'||c.id===state.course);
 return card({id:'today-courses',icon:'book',title:'正在長出的能力',subtitle:'理解，比完成更重要',meta:`${list.length} ${list.length===1?'PATH':'PATHS'}`,className:'courses-card',body:`<div class="card-course-hero" data-hero="true">${list.map(c=>`<button class="course-progress" data-course-detail="${c.id}" aria-label="查看${c.name}，${c.completed} / ${c.total}章"><span class="course-name-row"><span class="course-dot ${c.color}"></span>${c.name}${sparkline(c.spark)}</span><span class="course-track"><span style="width:${c.completed/c.total*100}%"></span></span><span class="course-meta-row"><span>${c.completed} / ${c.total} 章</span><strong>${Math.round(c.completed/c.total*100)}%</strong></span></button>`).join('')}</div>`});
}
function blankCard(state){
 return card({id:'today-blank',icon:'leaf',title:'還沒開始，也很好',subtitle:'給好奇心留一塊空地',meta:'OPEN',className:'blank-card',body:`<div class="blank-plot" data-hero="true"><div class="plot-ground">${state.todaySeed?'<span class="seed-sprout"></span>':''}</div></div><div class="blank-mascot">${mascot(95)}</div><h3>${state.todaySeed?'好奇，已經發芽。':'下一件想學的事？'}</h3><p>${state.todaySeed?'留好了探索的位置，隨時可以從一個問題開始。':'這裡不是空缺，是還沒被定義的可能。'}</p><button class="quiet" id="plant-seed">${state.todaySeed?'重新留白':'留一個位置'}</button>`});
}
export function renderToday(data,state){return `<section class="today-grid" aria-label="今日工作台">${focusCard(data,state)}${calendarCard(data,state)}${tasksCard(data,state)}${coursesCard(data,state)}${blankCard(state)}</section>`;}
export function bindToday(root,{data,state,update,toast,toggleTimer}){
 root.querySelectorAll('[data-calendar-date]').forEach(b=>b.addEventListener('click',()=>update({selectedDate:b.dataset.calendarDate})));
 root.querySelectorAll('[data-day-bar]').forEach(b=>b.addEventListener('click',()=>{const d=data.daily.find(d=>d.date===b.dataset.dayBar);const n=state.course==='all'?d.minutes:d.byCourse[state.course];root.querySelector('#chart-detail').textContent=`${d.date.replaceAll('-','/')} · ${formatMinutes(n)}${d.holiday?' · 假期裡的一點投入':''}`;root.querySelectorAll('[data-day-bar]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));}));
 root.querySelectorAll('[data-task]').forEach(b=>b.addEventListener('click',()=>{const done=new Set(state.tasksDone||[]);if(done.has(b.dataset.task))done.delete(b.dataset.task);else done.add(b.dataset.task);update({tasksDone:[...done]});toast('已更新今天的下一小步。');}));
 root.querySelectorAll('[data-course-detail]').forEach(b=>b.addEventListener('click',()=>{const c=data.courses.find(c=>c.id===b.dataset.courseDetail);toast(`${c.name}：已完成 ${c.completed} 章，還有 ${c.total-c.completed} 次小小突破。`);}));
 root.querySelector('#plant-seed')?.addEventListener('click',()=>{update({todaySeed:!state.todaySeed});toast(state.todaySeed?'留好位置了，讓好奇心慢慢長大。':'空地回來了，下一步由你決定。');});
 root.querySelector('#focus-button')?.addEventListener('click',toggleTimer);
}
