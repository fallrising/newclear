'use strict';
const $=id=>document.getElementById(id), el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
const titles={opencode:'OpenCode',grok:'Grok',pi:'Pi',cursor:'Cursor'};
const models={opencode:'Strata · Qwen3.8 Flash Next Q2_0',grok:'grok-4.6',pi:'DeepSeek · deepseek-flash',cursor:'Composer 2.5'};
const labels={completed:'完成且產物已核對',failed:'失敗',stopped:'已停止',cancelled:'已取消',startup_only:'僅啟動檢查',incomplete:'尚無最終報告',unverified:'證據不足',invalid:'無效紀錄'};
const modes={revision:'單檔修改提案',text:'本地文字任務',task:'合成檔案任務',terminal:'合成任務＋保留原生終端',http_401:'本機 401 故障檢查',http_429:'本機 429 故障檢查',crash:'本機 CLI 崩潰檢查',cancel:'本機原生取消檢查',question:'原生問答確認檢查',host_restart:'Office 重啟檢查',resume:'原生 session 重新連接檢查'};
const errors={remote_grant_retry_changed:'失敗紀錄或重試歷史已變更，舊授權不可再用。請核對最新紀錄後重新授權。',remote_grant_retry_unavailable:'此失敗紀錄已不符合重試條件。請核對最新紀錄及清理狀態。',remote_grant_task_mismatch:'這份授權不適用於所選任務，請核對授權範圍。',project_text_unavailable:'來源目錄無法讀取，或超出文字檔限制。請查看登記目錄及操作說明。',unknown_project:'請先選擇已登記的工作目錄。',plan_changed:'來源檔案已變更，請重新查看計畫。',cleanup_unconfirmed:'上次執行的清理尚未確認。請先核對所屬程序，再依 CLI 流程確認；重啟頁面不會解除阻擋。',execution_state_unavailable:'無法確認共用執行狀態，暫停派工。請檢查本機狀態檔與權限。',forbidden:'連線未授權。請使用啟動時顯示的登入網址。',execution_busy:'已有工作執行中。請等候清理完成。',plan_expired_or_used:'計畫已使用或逾時，請重新查看計畫。',remote_execution_requires_cli:'遠端付費執行需使用已授權的 CLI 流程。',remote_grants_not_enabled:'此操作台未明確接受所選工位的遠端授權；請回到 CLI 建立並接受一次性授權。',remote_grant_unavailable:'找不到可用的一次性遠端授權；請由 operator 重新以 CLI 建立。',remote_grant_used:'這個一次性授權已被使用或撤銷；請重新查看計畫並由 CLI 建立新授權。',remote_grant_expired:'一次性授權已逾時；請由 operator 重新以 CLI 建立。',remote_grant_source_changed:'執行程式或限制已變更；舊授權不可再用，請重新建立。',remote_grant_provider_not_supported:'此工位不支援一次性遠端授權。',remote_grant_invalid:'一次性授權格式或安全檢查未通過；請重新建立。',retry_limit_reached:'此任務已用完兩次重試。',retry_requires_latest_attempt:'請選擇這個任務最新的失敗紀錄。',retry_source_changed:'執行程式已更新，此舊紀錄不能直接重試。',retry_history_unavailable_or_invalid:'這筆紀錄沒有可驗證的重試歷史。',retry_requires_clean_failed_run:'只有已失敗且清理完成的任務可以重試。'};
const fragment=new URLSearchParams(location.hash.slice(1));
let resultsOnly=fragment.get('view')==='results',viewStorageFailed=false,token='';
try{
 resultsOnly=resultsOnly||sessionStorage.getItem('office-view')==='results';
 if(resultsOnly)sessionStorage.setItem('office-view','results');
 // Original source-local login mechanism; no token is accepted from Fanzloud.
 if(fragment.get('token')){sessionStorage.setItem('office-token',fragment.get('token'));history.replaceState(null,'',location.pathname);}
 token=sessionStorage.getItem('office-token')||'';
}catch{resultsOnly=true;viewStorageFailed=true;}
let provider='opencode',currentPlan=null,state=null,fetching=false,planGeneration=0,jobsSignature='',runsSignature='';
async function api(path,data){
 if(resultsOnly&&data!==undefined)throw new Error('唯讀成果介面不提供此操作。');
 const response=await fetch(path,{method:data===undefined?'GET':'POST',headers:{Authorization:`Bearer ${token}`,...(data===undefined?{}:{'Content-Type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)}),cache:'no-store'});
 const value=await response.json();if(!response.ok)throw new Error(errors[value.error]||'目前無法執行此操作。請檢查環境或紀錄後再試。');return value;
}
function executionBlocked(){return !!state?.active_job||state?.shared_execution?.status!=='available';}
function formatTime(value){if(!value)return '未知時間';const date=new Date(value*1000);return Number.isNaN(date.getTime())?'未知時間':date.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});}
function selectedGrant(){return (state?.remote_grants?.pending||[]).find(grant=>grant.provider===provider)||null;}
function selectedGrantsEnabled(){return (state?.remote_grants?.enabled_providers||[]).includes(provider);}
function limitValue(limits,names){for(const name of names)if(limits&&limits[name]!==undefined)return limits[name]===null?'無硬上限':limits[name];return '未記錄';}
function describeLimits(limits){return [['請求上限',limitValue(limits,['provider_request_cap','requests','max_requests','request_limit'])],['每請求輸出 token 上限',limitValue(limits,['output_tokens_per_request_cap','output_tokens_per_request','max_output_tokens','per_request_output_tokens'])],['逾時',limitValue(limits,['timeout_s','timeout_seconds','wall_timeout_s'])==='未記錄'?'未記錄':`${limitValue(limits,['timeout_s','timeout_seconds','wall_timeout_s'])} 秒`],...(limits?.tool_hook_gate!==undefined?[['工具操作上限',limits.tool_hook_gate]]:[]),...(limits?.artifact_bytes_cap!==undefined?[['產物 bytes 上限',limits.artifact_bytes_cap]]:[]),['金額上限','無金額上限']];}
function showExecution(){
 const status=state?.shared_execution?.status||'unavailable',owned=!!state?.active_job;
 const text=owned?['本操作台有工作執行中','請等待工作清理完成，或使用下方的停止按鈕。']:status==='available'?['可以開始一項工作','沒有偵測到持鎖工作或尚未確認的中斷紀錄。']:status==='busy'?['其他入口有工作執行中','請回到啟動該工作的終端或操作台查看。此頁不接管或停止它，也不會重送任務。']:status==='cleanup_unconfirmed'?['上次執行的清理尚未確認','重啟不會解除阻擋。請先核對所有所屬程序已退出，再依 CLI 的中斷確認流程處理；原紀錄會保留。']:['無法確認執行狀態','暫停派工。請檢查本機狀態檔與權限；請勿直接刪除中斷紀錄。'];
 $('execution-state').dataset.state=owned?'owned':status;$('execution-title').textContent=text[0];$('execution-note').textContent=text[1];
}
function message(text){$('message').textContent=text;}
function invalidate(){planGeneration++;currentPlan=null;$('plan-card').hidden=true;}
function selectProvider(next){
 provider=next;invalidate();$('selected').textContent=titles[provider];$('model').textContent=models[provider];
 for(const button of $('providers').children)button.setAttribute('aria-pressed',String(button.dataset.provider===provider));
 $('mode').replaceChildren();
 const available=provider==='opencode'?['task','terminal','text','revision']:provider==='pi'?['task','http_401','http_429','crash','cancel','question','resume','host_restart']:['task'];
 for(const mode of available){const option=el('option',modes[mode]);option.value=mode;$('mode').append(option);}
 updateNote();showCheck();
}
function updateNote(suppressInvalidate=false){if(suppressInvalidate!==true)invalidate();const mode=$('mode').value;$('text-fields').hidden=!['text','revision'].includes(mode);$('target-fields').hidden=mode!=='revision';if(suppressInvalidate!==true)refreshTargets();let note=mode==='revision'?'選擇一個來源檔案並描述修改需求，完成後審閱差異、下載替代檔案。':mode==='text'?'使用本地 Strata 閱讀文字檔，依你的要求產生一份可下載的文件。':mode==='terminal'?'任務完成後保留本地模型與原生終端，直到你停止執行。':mode==='host_restart'?'重啟 Office 後保留中斷工位，再明確接回相同 session；不呼叫模型。':mode==='resume'?'用本機錯誤建立歷史，再明確接回同一 session；不重送任務、不呼叫模型。':mode==='question'?'測試指令的原生確認介面；拒絕、接受與逾時，不呼叫模型。':mode==='cancel'?'讓真實 Pi 等待本機請求，再驗證原生取消；不呼叫模型。':mode.startsWith('http_')||mode==='crash'?'使用真實 Pi CLI 與本機故障，不呼叫模型。':provider==='opencode'?'使用本機 Strata，讀取合成 input.json 並寫入 result.json。':'此工位目前可查看計畫，頁面不啟動付費任務。';
 if(['pi','cursor'].includes(provider)&&mode==='task'){const grant=selectedGrant();note=grant?`operator 已以 CLI 建立${grant.scope==='retry'?'指定失敗紀錄的重試':'首次任務'}一次性授權（指紋 ${grant.fingerprint}，到期 ${formatTime(grant.expires_at)}）。瀏覽器只能使用伺服器端已存在的授權，不能建立授權。`:`${selectedGrantsEnabled()?'尚無可用的一次性授權。':'此操作台未接受遠端授權。'}請由 operator 在終端執行 grant ${provider} --confirm-paid-remote-run，並以 --accept-remote-grant ${provider} 啟動操作台；本頁不提供建立授權的按鈕。`;}
 $('mode-note').textContent=note;}
let targetGeneration=0;
async function refreshTargets(){
 const generation=++targetGeneration;invalidate();$('target').replaceChildren();
 const project=$('project').value;if($('mode').value!=='revision'||!project)return;
 try{const result=await api('/api/project',{project});if(generation!==targetGeneration)return;
  for(const file of result.files){const option=el('option',file.name);option.value=file.name;$('target').append(option);}
 }catch(error){if(generation===targetGeneration)message(error.message);}
}
function showCheck(){const check=state?.checks[provider];$('check').textContent=!check?'尚未檢查環境。':!check.cli_compatible?'CLI 缺失或版本不相容。':!Object.values(check.runtime).every(Boolean)?'CLI 相容；執行環境尚未齊備。':check.credentials==='not_required'?'本地 CLI 與 Strata 環境已就緒，不需要遠端登入。':check.credentials==='missing'?'CLI 與環境就緒；尚無登入資料。Pi 本機故障檢查不需要登入。':check.credentials!=='present_unverified'?'CLI 與環境就緒；登入資料尚需處理。':'CLI 與環境就緒。登入資料存在不代表已驗證帳號或取得付費授權。';}
async function makePlan(selection){
 const generation=++planGeneration;
 try{message('');const received=await api('/api/plan',selection);if(generation!==planGeneration)return;currentPlan=received;const p=currentPlan.plan;$('plan-fields').replaceChildren();
  for(const [name,value] of [['工位',titles[p.provider]],['模型',p.model],['執行位置',p.remote?'遠端服務':'本機'],['操作',p.retry_of?`明確重試 ${p.attempt} / 2`:modes[selection.mode]]])$('plan-fields').append(el('dt',name),el('dd',value));
  if(['local_text','local_revision'].includes(p.task))for(const [name,value]of [['來源',p.project],['任務',p.prompt],['讀取檔案',p.source_files.join('、')],['交付檔案',p.target||p.output]])$('plan-fields').append(el('dt',name),el('dd',value));
  if(p.retry_of)$('plan-fields').append(el('dt','重試來源'),el('dd',p.retry_of));
  if(p.remote){
   for(const [name,value] of describeLimits(p.limits))$('plan-fields').append(el('dt',name),el('dd',String(value)));
   if(p.authorization?.kind==='server_grant')$('plan-fields').append(el('dt','授權指紋'),el('dd',`${p.authorization.fingerprint}（到期 ${formatTime(p.authorization.expires_at)}）`));
   else $('plan-fields').append(el('dt','授權狀態'),el('dd',p.authorization?.reason==='remote_grant_provider_not_supported'?'此工位須使用 CLI 的單次明確授權流程':p.retry_of?'需由 CLI 建立綁定此失敗紀錄的新重試授權；新任務授權不可套用':p.authorization?.reason==='remote_grants_not_enabled'?`需以 --accept-remote-grant ${p.provider} 啟動操作台`:`需由 CLI 建立新的 ${p.provider} 一次性授權`));
  }
  $('plan-note').textContent=p.task==='local_revision'?'產生替代檔案及差異供審閱。原檔不變，生成程式不會被執行或測試。':p.task==='local_text'?'使用上述檔案的副本；原目錄保留不動。完成後請檢查產物內容。':p.remote&&p.authorization?.kind==='server_grant'?'停止不保證已送出的請求不計費；授權用掉後須重新以 CLI 授權，不會自動重跑。確認視窗僅用於防止誤觸。':p.remote?'此遠端計畫需新授權（CLI），本頁不可建立或延長授權，也不可執行。':p.keep_open?'本地模型會持續載入，完成操作後請按「停止執行」。':'只啟動這一次，不會自動重試或切換模型。';
  $('execute').textContent=p.remote?'使用一次性授權啟動遠端任務':'確認並啟動';$('execute').disabled=!currentPlan.executable||executionBlocked();$('plan-card').hidden=false;
 }catch(e){message(e.message);}
}
const resultLabel=run=>run.task_kind==='local_revision'&&run.status==='completed'?(run.artifact.changed?'修改提案待審閱':'提案無內容變更'):run.task_kind==='local_text'&&run.status==='completed'?'已產生文件，待確認':(labels[run.status]||run.status||'unknown');
async function sha256Hex(text){const bytes=new TextEncoder().encode(text),digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');}
function downloadText(name,text){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=el('a','');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function addVerifiedDownload(container,name,text,expected){const button=el('button',`下載 ${name}`),note=el('p','正在核對下載內容 SHA-256…');button.className='download';button.disabled=true;note.className='download-status';container.append(button,note);if(!expected){note.textContent='下載內容 SHA-256：未記錄，無法下載。';return;}sha256Hex(text).then(actual=>{if(actual===expected){note.textContent=`下載內容 SHA-256：${expected}`;button.disabled=false;button.onclick=()=>downloadText(name,text);}else{note.textContent=`下載內容 SHA-256：${expected}；integrity mismatch`;button.textContent=`下載 ${name}（integrity mismatch）`;}}).catch(()=>{note.textContent='下載內容 SHA-256：integrity mismatch';});}
function showDetail(run){const d=$('detail');d.replaceChildren(el('h3',`${titles[run.provider]||run.provider} · ${resultLabel(run)}`),el('p',run.id),el('p',`模型：${run.model||'未記錄'}；清理：${run.cleanup_verified?'已確認':'尚未確認'}`));
 if(run.authorization?.kind==='server_grant')d.append(el('p',`遠端一次性授權指紋：${run.authorization.fingerprint}`));
 if(run.remote_usage)d.append(el('p',`遠端用量：${run.remote_usage.requests??0} 次請求，${run.remote_usage.output_tokens??'未知'} output tokens。`));
 if(run.test_scenario==='native_pi_host_restart')d.append(el('p',run.host_restart_check_passed?'Office 重啟驗收通過；歷史保留、無自動重跑，原任務未完成。':'Office 重啟驗收尚未通過。'));
 else if(run.test_scenario==='native_pi_resume')d.append(el('p',run.resume_check_passed?'同 session 重新連接驗收通過；原任務未完成，沒有模型推論。':'重新連接驗收尚未通過。'));
 else if(run.test_scenario==='native_pi_cancel')d.append(el('p',run.cancel_check_passed?'原生取消驗收通過，沒有模型推論。':'取消驗收尚未通過，沒有模型推論。'));
 else if(run.test_scenario==='native_pi_question')d.append(el('p',run.question_check_passed?'原生問答確認檢查通過（無模型推論）。':'原生問答確認檢查未驗證／失敗，沒有模型推論。'));
 else if(run.test_scenario)d.append(el('p','本機故障注入；沒有模型推論。'),el('p',run.failure_check_passed?'故障驗收通過，任務仍為失敗。':'故障驗收證據不足。'));
 if(run.retry)d.append(el('p',`原始紀錄：${run.retry.root}；${run.retry.attempt===0?'首次執行':`明確重試 ${run.retry.attempt} / 2`}`));
 if(run.task_kind==='local_text')d.append(el('p','本地文字任務；執行狀態與檔案 hash 已核對，內容仍需你確認。'));
 if(run.task_kind==='local_revision')d.append(el('p','單檔修改提案；原檔未套用，程式尚未執行或測試。'));
 if(run.artifact&&['text','revision'].includes(run.artifact.kind)&&run.artifact.status==='verified'){
 if(run.artifact.kind==='revision'){const displayChanged=run.artifact.display_changed!==undefined?run.artifact.display_changed:run.artifact.changed;d.append(el('h3',run.artifact.target),el('p',`原始檔案 SHA-256：${run.artifact.before_sha256}`));if(run.artifact.changed&&!displayChanged)d.append(el('p','原始 bytes 有變更；遮蔽後下載內容無變更（secret-only change）。'));const diff=el('pre',displayChanged?run.artifact.diff:'無內容變更');diff.className='revision-diff';d.append(el('h4','修改差異'),diff);const original=el('details','');original.append(el('summary','查看原始內容'),el('pre',run.artifact.original));d.append(original,el('h4','替代內容'));}
d.append(el('h3',run.artifact.name),el('pre',run.artifact.text),el('p',`原始產物 SHA-256：${run.artifact.sha256}`));addVerifiedDownload(d,run.artifact.name,run.artifact.text,run.artifact.display_sha256);}
 else if(run.artifact?.content){d.append(el('pre',JSON.stringify(run.artifact.content,null,2)),el('p',`原始產物 SHA-256：${run.artifact.sha256||'未通過核對'}`));if(run.artifact.export_canonical)d.append(el('p','下載為遮蔽後的標準格式 JSON。'));if(run.artifact.export_text)addVerifiedDownload(d,'result.json',run.artifact.export_text,run.artifact.display_sha256);}else d.append(el('p','沒有可顯示的已核對產物。'));
 const close=el('button','關閉詳細內容');close.className='quiet';close.onclick=()=>d.hidden=true;d.append(close);d.hidden=false;d.focus();
}
function renderRuns(){if(!state)return;const signature=JSON.stringify([state.results.runs,$('filter').value]);if(signature===runsSignature)return;runsSignature=signature;const rows=state.results.runs.filter(r=>$('filter').value==='all'||r.provider===$('filter').value);$('count').textContent=`${rows.length} 筆紀錄 · 更新頁面不會重跑任務`;$('runs').replaceChildren();
 for(const run of rows){const tr=el('tr',''),agent=el('td',titles[run.provider]||run.provider);if(run.ref)tr.dataset.ref=run.ref;if(run.root!==undefined)tr.dataset.root=String(run.root);agent.append(el('small',run.model||'未記錄模型'));const id=el('td',run.id);if(run.retry)id.append(el('small',run.retry.attempt?`明確重試 ${run.retry.attempt} / 2`:'首次執行'));
 const status=el('td',resultLabel(run));if(run.status==='completed')status.className='success';const actions=el('td',''),detail=el('button','查看結果');detail.className='quiet';detail.onclick=()=>showDetail(run);actions.append(detail);
 if(!resultsOnly&&run.provider==='pi'&&run.status==='failed'&&run.retry&&run.root===1&&run.ref){const retry=el('button',run.remote||run.authorization?'重試計畫（需新授權）':'重試計畫');retry.className='quiet';retry.onclick=()=>{selectProvider('pi');message(run.remote||run.authorization?'遠端重試需由 CLI 建立綁定此紀錄的一次性授權，查看計畫後再明確確認執行。':'');makePlan({retry_ref:run.ref});$('plan-card').scrollIntoView({block:'nearest'});};actions.append(retry);}
 tr.append(agent,id,status,actions);$('runs').append(tr);}
}
function renderJobs(){const signature=JSON.stringify(state.jobs);if(signature===jobsSignature)return;jobsSignature=signature;const jobs=$('jobs');jobs.replaceChildren();if(!state.jobs.length){const empty=el('p','目前沒有從此操作台啟動的工作。');empty.className='empty';jobs.append(empty);}
 for(const job of state.jobs){const box=el('article','');box.className='job';box.dataset.job=job.id;box.dataset.phase=job.phase;box.append(el('strong',`${titles[job.provider]}${job.remote?' · 遠端':''}`),el('small',job.run_id||'正在準備執行環境'));
 if(job.remote){const auth=el('p',job.authorization_consumed===true?`授權已使用${job.authorization_fingerprint?`（指紋 ${job.authorization_fingerprint}）`:''}`:job.authorization_consumed===false?'一次性授權尚未標記為已使用。':'授權使用狀態無法確認，請勿重跑。');auth.className='remote-auth';box.append(auth);}
 box.append(el('p',job.phase==='stopping'?'正在停止與清理，請稍候。':job.remote&&['stopped','cancelled'].includes(job.result?.status)?labels[job.result.status]+'。已送出的遠端請求仍可能計費。':job.terminal_url?'原生終端已就緒；本地模型保持載入。':job.phase==='running'?'正在執行，完成後會顯示核對結果。':job.result?resultLabel(job.result):job.remote&&job.authorization_consumed===true?'授權已使用，未產生紀錄。':'執行已退出，尚無可核對報告。'));
 if(job.terminal_url){const a=el('a','開啟原生終端');const opened=`office-terminal-${job.id}`;const login=new URL(job.terminal_url);login.search='?next=/lite';a.href=sessionStorage.getItem(opened)?new URL('/lite',login).href:login.href;a.onclick=()=>{sessionStorage.setItem(opened,'1');jobsSignature='';};a.target='_blank';a.rel='noopener noreferrer';a.className='terminal';box.append(a);}
 if(job.phase!=='finished'){const stop=el('button','停止執行');stop.className='stop';stop.disabled=job.phase==='stopping';stop.onclick=async()=>{stop.disabled=true;try{await api('/api/stop',{job_id:job.id});await refresh();}catch(e){message(e.message);}};box.append(stop);}
 if(job.result&&job.phase==='finished'){const button=el('button','查看本次結果');button.className='quiet';button.onclick=()=>showDetail(job.result);box.append(button);}jobs.append(box);}
}
async function refresh(){if(fetching)return;fetching=true;try{state=await api('/api/state');const projects=state.projects||[],signature=JSON.stringify(projects);if($('project').dataset.signature!==signature){const selected=$('project').value;$('project').replaceChildren();for(const p of projects){const option=el('option',p.name);option.value=p.id;$('project').append(option);}if(projects.some(p=>p.id===selected))$('project').value=selected;$('project').dataset.signature=signature;refreshTargets();} $('project-help').textContent=projects.length?'只讀取已登記目錄的支援文字檔。':'尚未登記來源目錄。啟動操作台時使用 --project 指定文字檔目錄。';showExecution();showCheck();if(['pi','cursor'].includes(provider)&&$('mode').value==='task')updateNote(true);renderJobs();renderRuns();if(currentPlan)$('execute').disabled=!currentPlan.executable||executionBlocked();}catch(e){state=null;showExecution();$('execute').disabled=true;message(e.message);}finally{fetching=false;}}
function clearResultView(){
 state=null;runsSignature='';$('runs').replaceChildren();$('count').textContent='尚無可讀取的結果。';
 $('detail').replaceChildren();$('detail').hidden=true;
}
async function refreshResults(){
 if(fetching)return;
 clearResultView();
 if(viewStorageFailed){message('此分頁無法使用登入所需的儲存空間；請恢復分頁儲存後，從原 Office 入口重新開啟。');return;}
 if(!token){message('尚未登入。請在此 Office 分頁開啟原終端顯示的私人登入網址，再查看成果。');return;}
 fetching=true;$('readonly-refresh').disabled=true;message('正在讀取既有成果…');
 try{
  const value=await api('/api/state');
  if(!Array.isArray(value?.results?.runs))throw new Error('invalid result state');
  state=value;renderRuns();message('已讀取 Office 既有成果；來源狀態與產物核對結果如下。');
 }catch{clearResultView();message('無法讀取成果：連線不可用或登入已失效。請核對原 Office 入口，必要時在此分頁重新開啟原私人登入網址；不會重跑工作。');}
 finally{fetching=false;$('readonly-refresh').disabled=false;}
}
if(resultsOnly){
 // Pasting the original launch URL in this same tab may be a hash-only navigation.
 addEventListener('hashchange',()=>{if(new URLSearchParams(location.hash.slice(1)).get('token'))location.reload();});
 $('office-operations').hidden=true;$('readonly-info').hidden=false;
 $('office-title').textContent='Office 既有成果';document.title='Agent Office · 唯讀成果';
 $('office-intro').textContent='從原來源查看結果；不啟動或修改工作。';
 $('office-footer').textContent='原生終端、session 與本地操作保留於完整 Office。此介面不授予新權限，也不改變工作狀態。';
 $('filter').onchange=renderRuns;$('readonly-refresh').onclick=refreshResults;
 $('return-console').disabled=viewStorageFailed;
 $('return-console').onclick=()=>{
  try{sessionStorage.removeItem('office-view');history.replaceState(null,'',location.pathname);location.reload();}
  catch{message('無法變更此分頁的模式；請回原 Office 入口。');}
 };
 refreshResults();
}else{
 $('office-operations').hidden=false;
for(const [id,title]of Object.entries(titles)){const b=el('button','');b.className='provider';b.dataset.provider=id;b.append(el('strong',title),el('small',id==='opencode'?'本地模型':id==='pi'?'遠端模型 / 本機故障驗收':'遠端模型'));b.onclick=()=>selectProvider(id);$('providers').append(b);}
$('mode').onchange=updateNote;$('filter').onchange=renderRuns;$('refresh').onclick=refresh;
$('project').onchange=refreshTargets;$('target').onchange=invalidate;$('prompt').oninput=invalidate;
$('plan').onclick=()=>makePlan({provider,mode:$('mode').value,...(['text','revision'].includes($('mode').value)?{project:$('project').value,prompt:$('prompt').value,...($('mode').value==='revision'?{target:$('target').value}:{})}:{})});
$('detect').onclick=async()=>{const target=provider;$('detect').disabled=true;try{message('正在檢查 CLI 與執行環境…');await api('/api/detect',{provider:target});message('環境檢查完成。');await refresh();}catch(e){message(e.message);}finally{$('detect').disabled=false;}};
$('execute').onclick=async()=>{if(!currentPlan)return;const chosen=currentPlan;if(chosen.plan.remote&&!confirm('使用伺服器端既有的一次性授權啟動遠端任務？停止不保證已送出的請求不計費；此確認只是防誤觸，不是授權來源。'))return;invalidate();$('execute').disabled=true;try{await api('/api/execute',{plan_id:chosen.plan_id});message('已啟動。重新整理或關閉分頁都不會重送任務。');await refresh();}catch(e){message(e.message);}};
selectProvider('opencode');refresh();setInterval(refresh,2000);

}
