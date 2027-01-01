import {data} from './data.js';
import {icon} from './ui.js';
import {loadSiteInfo} from './site-info.js';
import {renderToday,bindToday} from './views/today.js';
import {renderSprint,bindSprint} from './views/sprint.js';
import {renderGarden,bindGarden,resetGarden} from './views/garden.js';

const state={course:'all',range:'week',view:'today',selectedDate:data.now,tasksDone:[],timerRunning:false,timerStarted:false,timerRemaining:1500};
const views={today:{title:'今天，也長大一點。',subtitle:'把一點點時間，留給想成為的自己。',eyebrow:'A LITTLE PROGRESS, EVERY DAY',render:renderToday,bind:bindToday},sprint:{title:'讓目標，有路可走。',subtitle:'把遙遠的終點，拆成眼前做得到的一步。',eyebrow:'SMALL STEPS, A CLEAR DIRECTION',render:renderSprint,bind:bindSprint},garden:{title:'你花的時間，都在生長。',subtitle:'每一格累積，都是未來的自己留下的形狀。',eyebrow:'GOOD THINGS TAKE THEIR TIME',render:renderGarden,bind:bindGarden}};
const root=document.querySelector('#view');
document.querySelector('.skip-link').addEventListener('click',e=>{e.preventDefault();root.focus();root.scrollIntoView({block:'start'});});
let toastTimeout,timerInterval,timerEndsAt=null,expiresAt=null;
const dialog=document.querySelector('#about-dialog');
document.querySelector('#about-button').innerHTML=icon('settings');
document.querySelector('#close-dialog').innerHTML=icon('close');
document.querySelector('#about-button').addEventListener('click',()=>dialog.showModal());
document.querySelector('#close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog){const b=dialog.getBoundingClientRect();if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)dialog.close();}});
document.querySelector('#intro-streak').textContent=`已連續 ${data.streak} 天，替自己留一點時間`;
document.querySelector('#course-filters').innerHTML=`<button class="filter" data-course="all">所有課程</button>${data.courses.map(c=>`<button class="filter" data-course="${c.id}"><span class="course-dot ${c.color}" aria-hidden="true"></span>${c.name}</button>`).join('')}`;
document.querySelectorAll('[data-course]').forEach(b=>b.addEventListener('click',()=>update({course:b.dataset.course})));
document.querySelectorAll('[data-range]').forEach(b=>b.addEventListener('click',()=>update({range:b.dataset.range})));
function focusIdentity(element){if(!element||element===document.body)return null;const a=element.id?{id:element.id}:null;if(a)return a;for(const key of ['task','calendarDate','milestone','course','range','gardenMode','gardenCell','commit'])if(element.dataset?.[key]!==undefined)return{key,value:element.dataset[key]};return null;}
function restoreFocus(identity){if(!identity)return;const target=identity.id?document.getElementById(identity.id):[...document.querySelectorAll('*')].find(el=>el.dataset?.[identity.key]===identity.value);target?.focus({preventScroll:true});}
function render(){
 const current=views[state.view];
 document.querySelector('#page-title').textContent=current.title;
 document.querySelector('#page-subtitle').textContent=current.subtitle;
 document.querySelector('#page-eyebrow').textContent=current.eyebrow;
 document.querySelectorAll('[data-view]').forEach(el=>{if(el.dataset.view===state.view)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
 document.querySelectorAll('[data-course]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.course===state.course)));
 document.querySelectorAll('[data-range]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.range===state.range)));
 document.querySelector('.range-switch').hidden=state.view!=='today';
 root.innerHTML=current.render(data,state);
 current.bind(root,{data,state,update,toast,toggleTimer});
 paintTimer();
 document.title=`${current.title} · 日日學`;
}
function update(patch){const focused=focusIdentity(document.activeElement);Object.assign(state,patch);render();restoreFocus(focused);}
function toast(message){clearTimeout(toastTimeout);const el=document.querySelector('#toast');el.textContent=message;el.classList.add('visible');toastTimeout=setTimeout(()=>el.classList.remove('visible'),3500);}
function paintTimer(){const el=document.querySelector('#session-status');if(el&&state.timerRemaining===0){el.textContent='本段已完成';return;}if(el&&(state.timerStarted||state.timerRunning||state.timerRemaining<1500)){const m=Math.floor(state.timerRemaining/60),s=state.timerRemaining%60;el.textContent=`${state.timerRunning?'專注中':'已暫停'} ${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;}}
function toggleTimer(){state.timerRunning=!state.timerRunning;if(state.timerRunning){state.timerStarted=true;if(state.timerRemaining<=0)state.timerRemaining=1500;timerEndsAt=Date.now()+state.timerRemaining*1000;timerInterval=setInterval(()=>{state.timerRemaining=Math.max(0,Math.ceil((timerEndsAt-Date.now())/1000));paintTimer();if(state.timerRemaining===0){clearInterval(timerInterval);state.timerRunning=false;render();toast('這一小段專注完成了。起身走走，讓理解沉澱。');}},1000);}else{state.timerRemaining=Math.max(0,Math.ceil((timerEndsAt-Date.now())/1000));clearInterval(timerInterval);}render();document.querySelector('#focus-button')?.focus({preventScroll:true});}
function route(){const requested=location.hash.slice(1);state.view=Object.hasOwn(views,requested)?requested:'today';render();}
window.addEventListener('hashchange',route);
document.querySelector('#reset-button').addEventListener('click',()=>{clearInterval(timerInterval);resetGarden();for(const key of Object.keys(state))delete state[key];Object.assign(state,{course:'all',range:'week',view:location.hash.slice(1)||'today',selectedDate:data.now,tasksDone:[],timerRunning:false,timerStarted:false,timerRemaining:1500});if(!views[state.view])state.view='today';render();toast('已回到最初的示範。');});
function checkExpiry(){if(expiresAt&&Date.now()>=expiresAt){clearInterval(timerInterval);document.body.innerHTML='<main class="expired"><div><p class="eyebrow">UNTIL NEXT TIME</p><h1>這座學習小花園，暫時休息了。</h1><p>一週展示期已結束。原始碼與設計仍保存在交付檔，隨時可以再次種下。</p></div></main>';}}
loadSiteInfo().then(info=>{
 const note=document.querySelector('#expiry-note');
 if(info?.expiresAt===null){note.textContent=info.edition==='offline'?'離線保存版 · 三款互動示範':'設計實驗室 · 可重複使用';return;}
 if(typeof info?.expiresAt!=='string'||!Number.isFinite(Date.parse(info.expiresAt)))throw new Error('Invalid expiry information.');
 expiresAt=Date.parse(info.expiresAt);
 note.textContent=`展示至 ${new Intl.DateTimeFormat('zh-TW',{timeZone:info.timezone,month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(expiresAt)} (${info.timezone})`;
 checkExpiry();setInterval(checkExpiry,15000);
}).catch(error=>{document.querySelector('#expiry-note').textContent='展示資訊讀取失敗，請重新整理';console.error(error.message);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkExpiry();});
route();
