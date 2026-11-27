import {STRATEGIES,DEFAULT_CONFIG,LARGE_CONFIG,EXPERIMENTS,SWEEPS,validateConfig,marketSize,configuredMix,countsFromMix} from './engine.js';
import {LocalRunWorker} from './local-client.js';
import {avatar,pct,fmt,lineChart,legend,ENERGY_COLORS,methodology} from './visuals.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const state={view:'mixed',selected:2,mixed:null,classic:null,ecology:null,sweep:null,sweeps:{},worker:null,week:0,playing:false,timer:null,utility:false,selectedAgent:null,runConfig:null,runMode:null,compositionLinked:false,local:null};
const mixedCache=new Map();
let refreshTimer=null,selectionRevision=0;
const configKey=c=>JSON.stringify(validateConfig(c));
function rememberMixed(r){const key=configKey(r.config);mixedCache.delete(key);mixedCache.set(key,r);if(mixedCache.size>4)mixedCache.delete(mixedCache.keys().next().value);}
function applyMixed(r){rememberMixed(r);state.mixed=r;state.week=0;state.selectedAgent=null;positions.clear();renderMixed();}
const computeOptions=()=>({backend:$('#computeBackend').value,workers:Number($('#computeWorkers').value)});
async function initLocalCompute(){
  if(!['localhost','127.0.0.1'].includes(location.hostname))return;
  try{const response=await fetch('./api/capabilities');if(!response.ok)return;const capabilities=await response.json();if(!capabilities.local)return;state.local=capabilities;$('#localCompute').hidden=false;$('#computeBackend').innerHTML=(capabilities.metal?'<option value="metal">Metal GPU ＋ 多核心 CPU</option>':'')+'<option value="cpu">多核心 CPU</option>';$('#computeWorkers').innerHTML=Array.from({length:capabilities.maxWorkers},(_,i)=>`<option value="${i+1}">${i+1} 個並行招募季</option>`).join('');$('#computeWorkers').value=capabilities.recommendedWorkers;$('#computeInfo').textContent=capabilities.metal?`${capabilities.device} · Metal 已就緒`:'本機 CPU 引擎已就緒';}catch{}
}
const percentKeys=['aiPenetration','aiReduction','exploration','detectOnsite','detectOA','ghostRate','sponsorSmall'];
function setForm(input){const c=validateConfig(input);for(const key of Object.keys(c)){const el=$(`#${key}`);if(!el)continue;if(el.type==='checkbox')el.checked=c[key];else el.value=percentKeys.includes(key)?Math.round(c[key]*100):key==='inflation'?Math.round(c[key]*1000):c[key];}renderMixture(c.mixture);updateOutputs();}
function readConfig(){const c={...DEFAULT_CONFIG};for(const el of $('#configForm').elements){if(!el.name||el.name.startsWith('mixWeight'))continue;c[el.name]=el.type==='checkbox'?el.checked:percentKeys.includes(el.name)?Number(el.value)/100:el.name==='inflation'?Number(el.value)/1000:Number(el.value);}c.mixture=STRATEGIES.map(s=>Number($(`#weight-${s.id}`).value));return validateConfig(c);}
function renderMixture(weights){$('#mixControls').innerHTML=STRATEGIES.map(s=>`<div class="mix-row" data-mix-id="${s.id}"><label for="weight-${s.id}" style="color:${s.color}">${s.short}</label><input id="weight-${s.id}" name="mixWeight${s.id}" type="number" min="0" max="1000" step="1" value="${weights[s.id]}" aria-label="${s.name}權重"><output id="mix-count-${s.id}"></output></div>`).join('');}
function updateOutputs(){for(const el of $$('#configForm input[type=range]')){const output=$(`output[for="${el.id}"]`);output.textContent=el.id==='capacity'?`${el.value} 份`:el.id==='inflation'?(Number(el.value)/1000).toFixed(3):`${el.value}%`;el.style.setProperty('--fill',`${(el.value-el.min)/(el.max-el.min)*100}%`);}
  const n=Number($('#population').value),count=Number($('#strategyCount').value),market=marketSize({population:n,scaleOpenings:$('#scaleOpenings').checked});
  $('#marketPreview').textContent=`${fmt(n)} 人 · ${fmt(market.firms)} 個職缺 · 原始 ${fmt(market.baseHC)} HC`;
  $('#marketFoot').innerHTML=`${fmt(n)} 位參賽者 · ${fmt(market.firms)} 個職缺<br>每季 16 週 · 每週 100 點精力`;
  const weights=STRATEGIES.map(s=>s.id<count?Math.max(0,Number($(`#weight-${s.id}`).value)||0):0),sum=weights.reduce((a,b)=>a+b,0),counts=sum?countsFromMix(n,weights):Array(12).fill(0);
  $$('[data-mix-id]').forEach(row=>row.hidden=Number(row.dataset.mixId)>=count);
  STRATEGIES.forEach(s=>{$(`#mix-count-${s.id}`).textContent=sum?`${pct(weights[s.id]/sum,1)} · ${fmt(counts[s.id])} 人`:'—';});
  $('#heroEyebrow').textContent=`${count===7?'SEVEN':'TWELVE'} STRATEGIES. A BIGGER JOB MARKET.`;
  $('#heroCopy').textContent=`${count} 種固定打法，${fmt(n)} 人。改變市場組成，看看誰能把機會變成 Offer。`;
  $('#mixSummary').textContent=`${weights.filter(w=>w>0).length} 種參賽`;
}
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;setTimeout(()=>{$('#toast').hidden=true;},3500);}
function currentResult(){return state.view==='ecology'?state.ecology?.[0]?.result:state.view==='sweep'?state.sweep?.results?.[0]?.result:state.mixed;}
function compositionKey(c){return JSON.stringify([c.population,c.strategyCount,c.scaleOpenings,countsFromMix(c.population,configuredMix(c))]);}
function compositionMismatch(){
  const r=currentResult();if(!r)return true;
  try{return compositionKey(readConfig())!==compositionKey(validateConfig(state.view==='sweep'?state.sweep.config:r.config));}catch{return true;}
}
function syncResultVisibility(){
  const r=currentResult(),mode=state.view==='replay'?'mixed':state.view;
  const pending=(state.compositionLinked&&compositionMismatch())||(!r&&((state.worker&&state.runMode===mode)||refreshTimer));
  $$('.view').forEach(el=>el.hidden=pending||el.id!==`${state.view}View`);
  $('#metrics').hidden=pending;$('#resultMeta').hidden=pending;$('#resultPending').hidden=!pending;$('#exportButton').disabled=!r||pending;
  if(pending){$('#pendingTitle').textContent=refreshTimer?'準備更新市場組成':state.worker?'正在更新市場組成':'市場組成尚未更新';$('#pendingStatus').textContent=$('#runStatus').textContent;}
}
function checkStale(){syncResultVisibility();const r=currentResult();$('#staleBanner').textContent='下方結果使用不同設定；請執行實驗，套用左側的市場條件。';if(!r||!$('#resultPending').hidden){$('#staleBanner').hidden=true;return;}try{const c=readConfig(),base=validateConfig(state.view==='sweep'?state.sweep.config:r.config);$('#staleBanner').hidden=configKey(c)===configKey(base)&&(state.view!=='sweep'||state.sweep.key===$('#sweepKey').value);}catch{$('#staleBanner').hidden=false;}}
function clearScheduledRefresh(){if(refreshTimer!==null){clearTimeout(refreshTimer);refreshTimer=null;}}
function scheduleCompositionRefresh(delay=0){
  selectionRevision++;state.compositionLinked=true;stopRun();stopReplay();
  if(!delay){syncCompositionSelection();return;}
  $('#runStatus').textContent='設定已變更 · 停止輸入後自動更新…';$('#cancelButton').hidden=false;
  refreshTimer=setTimeout(()=>{refreshTimer=null;syncCompositionSelection();},delay);checkStale();
}
function syncCompositionSelection(){
  state.compositionLinked=true;stopRun();stopReplay();$('#cancelButton').hidden=true;
  let config;try{config=readConfig();}catch(e){$('#runStatus').textContent=e.message;checkStale();return;}
  const mode=state.view==='replay'?'mixed':state.view,cached=mode==='mixed'?mixedCache.get(configKey(config)):null;
  if(cached&&(!state.local||(cached.execution?.backend===computeOptions().backend&&cached.execution?.workers===computeOptions().workers))){applyMixed(cached);$('#runStatus').textContent=`已更新 ${fmt(config.population)} 人、${config.strategyCount} 策略 · 載入相同設定的 ${fmt(cached.seasons)} 季結果`;setView(state.view);return;}
  startRun(mode);
}
function updateMeta(){
  const r=currentResult();$('#exportButton').disabled=!r;
  if(!r){$('#resultMeta').textContent='尚未執行此組實驗 · 左側設定會套用到所有情境';$('#metrics').innerHTML='';checkStale();return;}
  const scenarios=state.view==='ecology'?state.ecology.length:state.view==='sweep'?state.sweep.results.length:1;
  const market=marketSize(validateConfig(r.config)),active=r.stats.filter(s=>s.n),equal=active.every(s=>s.n===active[0].n);
  $('#resultMeta').innerHTML=`<span class="meta-dot"></span><span>${scenarios>1?`${scenarios} 個情境 × `:''}${fmt(r.seasons)} 個招募季已完成</span><span>${fmt(r.config.population)} 人 · ${active.length} 種策略${scenarios>1?'（首個情境）':''}</span><span>SEED ${r.config.seed}</span><span>${state.view==='sweep'&&state.sweep.key==='visa'?'簽證：無 / 有':r.config.visa?'需要簽證贊助':'不需簽證贊助'}</span><span>v${r.version}</span>${r.execution?`<span>${r.execution.backend==='metal'?'Metal':'本機 CPU'} · ${r.execution.workers} 核${r.execution.cacheHit?' · 快取':''}</span>`:''}`;
  const metric=(label,value,unit,hint,icon)=>`<div class="metric"><div class="metric-label"><span>${label}</span><span class="metric-icon">${icon}</span></div><strong class="metric-value">${value}<small>${unit}</small></strong><span class="metric-hint">${hint}</span></div>`;
  $('#metrics').innerHTML=metric('參賽者',fmt(r.config.population),'人',scenarios>1?'每個情境相同總人數':equal?`${active.length} 種策略各 ${fmt(active[0].n/r.seasons)} 人`:`${active.length} 種策略 · 自訂比例`,'♙')+metric('獨立招募季',fmt(r.seasons),'季',scenarios>1?`${scenarios} 個情境，逐一重跑`:'同一制度，重複獨立實驗','◷')+metric('公布職缺名額',fmt(r.avgHC),'HC',`${fmt(market.firms)} 個職缺 · 原始 ${fmt(market.baseHC)} HC${scenarios>1?'（首組）':''}`,'▦')+metric('市場填補率',pct(r.fill),'',scenarios>1?'首個情境 · 各組比較見下方':`平均 ${r.avgHires.toFixed(1)} 人上岸`,'◉');
  checkStale();
}
function renderMixed(){
  const r=state.mixed;if(!r)return;
  const ranked=r.stats.filter(s=>s.n).slice().sort((a,b)=>b.winRate-a.winRate),top=ranked[0],runner=ranked[1],s=STRATEGIES[top.id];
  if(!r.stats[state.selected]?.n)state.selected=top.id;
  const overlap=runner&&top.ci!=null&&runner.ci!=null&&top.winRate-top.ci<=runner.winRate+runner.ci;
  $('#decision').innerHTML=`${avatar(top.id)}<div><p class="decision-kicker">這組條件下的領先策略</p><h2>${s.name}</h2><p>${!runner?'本場僅有一種參賽策略。':overlap?`與${STRATEGIES[runner.id].short}的區間重疊，可再看敏感度比較。`:`領先${STRATEGIES[runner.id].short} ${((top.winRate-runner.winRate)*100).toFixed(1)} 個百分點。${s.tagline}`}</p></div><div class="decision-number">${pct(top.winRate)}<small>16 週內取得 Offer</small></div>`;
  const max=Math.min(1,Math.max(.05,...ranked.map(x=>x.winRate+(x.ci||0)))*1.13);
  $('#ranking').innerHTML=ranked.map((x,i)=>`<button class="rank-row ${x.id===state.selected?'selected':''}" data-strategy="${x.id}" aria-pressed="${x.id===state.selected}"><span class="rank-number">${String(i+1).padStart(2,'0')}</span>${avatar(x.id)}<div><div class="rank-title"><span>${STRATEGIES[x.id].name}</span></div><div class="rank-track"><div class="rank-fill" style="background:${STRATEGIES[x.id].color};width:${x.winRate/max*100}%"></div>${x.ci==null?'':`<span class="rank-ci" style="left:${Math.max(0,x.winRate-x.ci)/max*100}%;width:${Math.min(1,x.winRate+x.ci)/max*100-Math.max(0,x.winRate-x.ci)/max*100}%"></span>`}</div></div><span class="rank-value">${pct(x.winRate)}<small>${x.ci==null?'單季結果':`±${(x.ci*100).toFixed(1)} pp`}</small></span></button>`).join('');
  renderDetail();
  const active=r.stats.filter(x=>x.n).map(x=>x.id);
  $('#timelineChart').innerHTML=lineChart(r.stats.filter(x=>x.n).map(x=>({name:STRATEGIES[x.id].name,color:STRATEGIES[x.id].color,values:x.weekly})),Array.from({length:16},(_,i)=>`W${i+1}`));
  $('#timelineLegend').innerHTML=legend(active);$('#rosterHeading').textContent=`認識 ${active.length} 種參賽策略`;
  $('#roster').innerHTML=active.map(k=>STRATEGIES[k]).map(s=>`<button class="roster-card ${s.id===state.selected?'selected':''}" style="--role-color:${s.color}" data-strategy="${s.id}" aria-pressed="${s.id===state.selected}">${avatar(s.id)}<strong>${s.name}</strong><small>${fmt(r.stats[s.id].n/r.seasons)} 人 · ${pct(r.stats[s.id].n/r.seasons/r.config.population,1)}</small><small>每週 ≤ ${s.apps} 份</small><div class="energy-mini" aria-label="精力 ${s.energy.join('/')} 點">${s.energy.map((v,i)=>`<i style="width:${v}%;background:${ENERGY_COLORS[i]}"></i>`).join('')}</div></button>`).join('');
  $$('[data-strategy]').forEach(b=>b.addEventListener('click',()=>{state.selected=Number(b.dataset.strategy);renderMixed();}));
}
function renderDetail(){
  const r=state.mixed,s=STRATEGIES[state.selected],x=r.stats[state.selected],steps=[['投遞',x.applications],['ATS 通過',x.ats],['OA 通過',x.oa],['Onsite',x.onsite],['接受 Offer',x.wins]];
  $('#strategyDetail').innerHTML=`<div class="strategy-identity">${avatar(s.id)}<div><h3>${s.name}</h3><p>${s.tagline}</p></div></div><div class="funnel">${steps.map(([label,n])=>`<div class="funnel-row"><span>${label}</span><div class="funnel-track"><div class="funnel-bar" style="background:${s.color};width:${x.applications?Math.sqrt(n/x.applications)*100:0}%"></div></div><span class="funnel-value">${fmt(n/r.seasons)}</span></div>`).join('')}</div><p class="panel-note">平均每季件數 · 長度以平方根縮放，保留小量階段可見度</p><div class="detail-stats"><div><span>ATS 通過率</span><b>${pct(x.atsRate)}</b></div><div><span>面試轉換率</span><b>${pct(x.conversion)}</b></div><div><span>上岸中位週</span><b>${x.medianWeek??'—'}${x.medianWeek?'<small> 週</small>':''}</b></div></div><p class="strategy-blurb">${s.desc}</p><div class="energy-breakdown">${['投遞','刷題','內推','作品／客製'].map((l,i)=>`<span><i style="background:${ENERGY_COLORS[i]}"></i>${l} ${s.energy[i]}</span>`).join('')}</div><label class="utility-control"><input type="checkbox" id="utilityToggle" ${state.utility?'checked':''}>同時觀察經濟效用</label><div id="utilityResult" class="utility-result" ${state.utility?'':'hidden'}>平均效用 <strong>${x.utility.toFixed(1)}</strong> · 平均疲勞 ${(x.burnout/x.n).toFixed(1)} · 每人被偵測 ${(x.detected/x.n).toFixed(2)} 次<br>Offer 主排行保持不變。</div>`;
  $('#utilityToggle').addEventListener('change',e=>{state.utility=e.target.checked;$('#utilityResult').hidden=!state.utility;});
}
function emptyExperiment(type){return `<div class="empty-experiment"><div class="empty-avatars">${(type==='ecology'?[0,3,4,2]:[1,2,3,4]).map(k=>avatar(k)).join('')}</div><h3>${type==='ecology'?'個人最優，會是市場最優嗎？':'讓排行榜接受另一種市場的考驗。'}</h3><p>${type==='ecology'?'把市場換成單一策略，再讓少數異類進場。看誰能從擁塞中找到機會。':'每個點保留相同能力分布與策略，只有選定的市場變數改變。'}</p><button class="run-button inline-run">${type==='ecology'?'執行 5 組生態實驗':'執行參數掃描'}</button></div>`;}
function renderEcology(){
  if(!state.ecology){$('#ecologyContent').innerHTML=emptyExperiment('ecology');$('.inline-run').onclick=()=>startRun('ecology');return;}
  const results=state.ecology;
  $('#ecologyContent').innerHTML=`<div class="ecology-grid">${results.map(p=>{const r=p.result,active=r.stats.filter(x=>x.n),weeks=active.reduce((n,x)=>n+(x.meanWeek||0)*x.wins,0)/Math.max(1,r.hires);return `<section class="panel eco-card"><div class="eco-avatars">${active.map(x=>avatar(x.id)).join('')}</div><h3>${p.label}</h3><small>${active.map(x=>`${STRATEGIES[x.id].short} ${Math.round(x.n/r.seasons)} 人`).join(' · ')}</small><div class="fill-value">${pct(r.fill)}</div><div class="eco-mini" role="img" aria-label="市場填補率 ${pct(r.fill)}"><span style="width:${r.fill*100}%;background:var(--lime)"></span><span style="width:${(1-r.fill)*100}%;background:var(--line)"></span></div><small>市場填補率 ${r.fillCI==null?'':`±${(r.fillCI*100).toFixed(1)} pp`}</small><div class="eco-row"><span>平均上岸週數</span><b>${r.hires?weeks.toFixed(1)+' 週':'—'}</b></div>${active.map(x=>`<div class="eco-row"><span style="color:${STRATEGIES[x.id].color}">${STRATEGIES[x.id].short}勝率</span><b>${pct(x.winRate)}</b></div>`).join('')}</section>`;}).join('')}</div><section class="panel"><div class="panel-head"><h2>少數策略的入侵紅利</h2><span class="subtle-tag">同一市場內比較</span></div>${results.filter(p=>p.id.includes('Invasion')).map(p=>{const resident=p.result.stats[0],inv=p.result.stats.find(x=>x.n&&x.id!==0),gap=(inv.winRate-resident.winRate)*100;return `<div class="sweep-insight">${STRATEGIES[inv.id].name}佔 10% 時，Offer 勝率為 <strong>${pct(inv.winRate)}</strong>，比同場海投王${gap>=0?'高':'低'} <strong>${Math.abs(gap).toFixed(1)} 個百分點</strong>。</div>`;}).join('')}<p class="panel-note">上岸平均週數只包含成功者；填補率以各季經 AI 縮減後公布的 HC 為分母。</p></section>`;
}
function renderSweep(){
  if(!state.sweep){$('#sweepContent').innerHTML=emptyExperiment('sweep');$('.inline-run').onclick=()=>startRun('sweep');return;}
  const {results,key}=state.sweep,active=results[0].result.stats.filter(s=>s.n).map(s=>STRATEGIES[s.id]);
  const winner=p=>p.result.stats.filter(s=>s.n).reduce((a,b)=>b.winRate>a.winRate?b:a),winners=results.map(p=>winner(p).id),unique=[...new Set(winners)];
  $('#sweepContent').innerHTML=`<section class="panel"><div class="panel-head"><div><p class="eyebrow">SENSITIVITY SWEEP</p><h2>${SWEEPS[key].name}</h2></div><span class="chart-unit">Offer 勝率</span></div>${lineChart(active.map(s=>({name:s.name,color:s.color,values:results.map(p=>p.result.stats[s.id].winRate)})),results.map(p=>p.label),{height:300})}<div class="legend">${legend(active.map(s=>s.id))}</div><div class="sweep-insight">${unique.length===1?`<strong>${STRATEGIES[unique[0]].name}</strong>在這 ${results.length} 個設定中都取得最高平均勝率。`:`領先策略會隨參數變動：${unique.map(k=>`<strong>${STRATEGIES[k].name}</strong>`).join('、')}分別在不同設定領先。`}</div><p class="panel-note">比較平均勝率；接近的策略可參考下方 ±95% 區間。</p><div class="table-wrap"><table class="data-table"><thead><tr><th>策略 / ${SWEEPS[key].name}</th>${results.map(p=>`<th>${p.label}</th>`).join('')}</tr></thead><tbody>${active.map(s=>`<tr><td style="color:${s.color}">${s.name}</td>${results.map((p,i)=>{const x=p.result.stats[s.id];return `<td class="${winners[i]===s.id?'winner':''}">${pct(x.winRate)}${x.ci==null?'':`<br><small>±${(x.ci*100).toFixed(1)} pp</small>`}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}
function setView(view){
  if(view!=='replay')stopReplay();state.view=view;
  $$('.tab').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $$('.view').forEach(el=>el.hidden=el.id!==`${view}View`);
  const mode=view==='replay'?'mixed':view;$('#runLabel').textContent={mixed:'執行混合錦標賽',ecology:'執行 5 組生態實驗',sweep:'執行參數掃描'}[mode];
  if(view==='ecology')renderEcology();if(view==='sweep')renderSweep();if(view==='replay')renderReplay();updateMeta();
  if(state.compositionLinked&&!state.worker&&refreshTimer===null&&compositionMismatch())syncCompositionSelection();
}
function startRun(mode=state.view==='replay'?'mixed':state.view){
  clearScheduledRefresh();$('#cancelButton').hidden=!state.worker;
  if(state.worker){toast('目前實驗正在運算，可先停止再開始另一組。');return;}
  let config;try{config=readConfig();}catch(e){toast(e.message);return;}
  const sweepKey=$('#sweepKey').value;
  stopReplay();state.runConfig={...config};state.runMode=mode;
  let worker;try{worker=state.local?new LocalRunWorker(computeOptions()):new Worker(new URL('./worker.js',import.meta.url),{type:'module'});}catch(e){toast(`無法啟動模擬：${e.message}`);return;}
  state.worker=worker;$('#runButton').disabled=true;$('#cancelButton').hidden=false;$('#progressTrack').hidden=false;$('#progressBar').style.width='0%';$('#runStatus').textContent='正在建立市場與參賽者…';checkStale();
  const start=performance.now();
  const clean=()=>{worker.terminate();state.worker=null;$('#runButton').disabled=false;$('#cancelButton').hidden=true;$('#progressTrack').hidden=true;};
  worker.onmessage=({data})=>{
    if(state.worker!==worker)return;
    if(data.type==='progress'){const elapsed=(performance.now()-start)/1000,remaining=data.done>4?Math.max(0,elapsed*(data.total/data.done-1)):null;$('#progressBar').style.width=`${data.done/data.total*100}%`;$('#runStatus').textContent=`${data.label} · ${fmt(data.done)} / ${fmt(data.total)} 季${remaining==null?'':` · 約剩 ${Math.ceil(remaining)} 秒`}`;syncResultVisibility();}
    if(data.type==='done'){
      clean();if(mode==='mixed'){applyMixed(data.results[0].result);}else if(mode==='ecology')state.ecology=data.results;else {state.sweep={key:sweepKey,config,results:data.results};state.sweeps[sweepKey]=state.sweep;$('#sweepKey').value=sweepKey;}
      $('#runStatus').textContent=data.execution?.cacheHit?'已載入本機快取 · 結果已更新':`完成 · ${((performance.now()-start)/1000).toFixed(1)} 秒${data.execution?` · ${data.execution.backend==='metal'?'Metal':'CPU'} / ${data.execution.workers} 核`:''} · 結果已更新`;
      setView(state.view);toast('實驗完成，結果已更新。');
    }
    if(data.type==='error'){clean();$('#runStatus').textContent=`運算失敗：${data.message}`;toast(data.message);checkStale();}
  };
  worker.onerror=e=>{if(state.worker!==worker)return;clean();$('#runStatus').textContent='運算失敗，請重新執行。';toast(e.message||'無法載入模擬引擎。');checkStale();};
  worker.postMessage({config,mode,sweepKey});
}
function stopRun(){const active=state.worker||refreshTimer!==null;clearScheduledRefresh();if(!active)return;if(state.worker){state.worker.onmessage=null;state.worker.onerror=null;state.worker.terminate();state.worker=null;}$('#runButton').disabled=false;$('#cancelButton').hidden=true;$('#progressTrack').hidden=true;$('#runStatus').textContent='已停止 · 可重新執行或調整市場組成';checkStale();}

// Replay is the recorded first season. Positions interpolate between actual weekly states.
const positions=new Map();let targets=[],frameHandle=null,lastFrame=0;
function renderReplay(){
  if(!state.mixed?.replay)return;
  const replay=state.mixed.replay,frame=replay.frames[state.week],population=replay.agents.length;$('#participantId').max=population;$('#replayEyebrow').textContent=`ONE SEASON, ${fmt(population)} STORIES`;$('#replaySeed').textContent=`單季 SEED ${replay.seed}`;
  $('#weekSlider').value=state.week;$('#weekSlider').style.setProperty('--fill',`${state.week/16*100}%`);$('#weekLabel').textContent=`第 ${state.week} / 16 週`;
  $('#weekSummary').innerHTML=[['本週投遞',fmt(frame.applications)],['ATS 通過',fmt(frame.ats)],['本週 Onsite',fmt(frame.onsite)],['新增 Offer',fmt(frame.hires)],['累計上岸',`${fmt(frame.cumulative)} / ${fmt(population)}`]].map(([l,v])=>`<div class="week-stat"><span>${l}</span><b>${v}</b></div>`).join('');
  const active=state.mixed.stats.filter(s=>s.n).map(s=>s.id),filter=$('#replayFilter'),signature=active.join(',');
  if(filter.dataset.signature!==signature){filter.innerHTML='<option value="all">全部參賽者</option>'+active.map(k=>`<option value="${k}">${STRATEGIES[k].name}</option>`).join('');filter.dataset.signature=signature;}
  $('#arenaLegend').innerHTML=legend(active);
  const visible=frame.agents.filter(a=>filter.value==='all'||a[1]===Number(filter.value));$('#replayVisibleCount').textContent=`顯示 ${fmt(visible.length)} / ${fmt(population)} 人`;
  const groups=Array.from({length:5},()=>[]);visible.forEach(a=>groups[a[2]].push(a));
  targets=[];
  groups.forEach((list,lane)=>{
    const laneW=210,innerW=188,innerH=390,cell=Math.min(24,Math.max(7,Math.sqrt(innerW*innerH/Math.max(1,list.length)*.72))),cols=Math.max(1,Math.floor(innerW/cell));
    list.forEach((a,i)=>{const x=20+lane*218+14+(i%cols)*cell+cell/2,y=92+Math.floor(i/cols)*cell*1.25;targets.push({id:a[0],k:a[1],phase:lane,blocked:a[3],x,y,size:Math.min(14,cell*.72)});if(!positions.has(a[0]))positions.set(a[0],{x,y});});
  });
  $('#arena').height=Math.max(500,...targets.map(t=>Math.ceil(t.y+t.size+24)));$('#arena').setAttribute('aria-label',`${fmt(visible.length)} 名參賽者的招募階段分布`);
  if(frameHandle)cancelAnimationFrame(frameHandle);lastFrame=performance.now();animateArena(lastFrame);
  if(state.selectedAgent!==null)showParticipant(state.selectedAgent);
}
function animateArena(now){
  const ctx=$('#arena').getContext('2d'),dt=Math.min(50,now-lastFrame);lastFrame=now;
  ctx.clearRect(0,0,1100,$('#arena').height);const names=['持續求職','ATS 通過','OA 通過','Onsite','取得 Offer'];let moving=false;
  for(let lane=0;lane<5;lane++){
    const x=10+lane*218;ctx.fillStyle=lane===4?'#1b2b24':'#1b252a';ctx.beginPath();ctx.roundRect(x,12,208,$('#arena').height-24,9);ctx.fill();
    ctx.font='500 15px "Noto Sans TC", sans-serif';ctx.fillStyle=lane===4?'#c2ee81':'#bac8ca';ctx.fillText(names[lane],x+15,38);ctx.font='12px "DM Sans",sans-serif';ctx.fillStyle='#71868c';ctx.fillText(`${targets.filter(t=>t.phase===lane).length} 人`,x+15,60);ctx.strokeStyle='#344147';ctx.beginPath();ctx.moveTo(x+12,72);ctx.lineTo(x+195,72);ctx.stroke();
  }
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const t of targets){
    const p=positions.get(t.id),factor=reduce?1:1-Math.exp(-dt/95);p.x+=(t.x-p.x)*factor;p.y+=(t.y-p.y)*factor;
    if(Math.abs(p.x-t.x)+Math.abs(p.y-t.y)>.5)moving=true;
    const s=t.size,x=p.x,y=p.y;ctx.fillStyle=STRATEGIES[t.k].color;
    ctx.beginPath();ctx.roundRect(x-s*.28,y,s*.56,s*.55,s*.15);ctx.fill();
    ctx.fillStyle=['#e8bb94','#dfac80','#b77c5f','#d3a484','#c58e66','#e6b794','#a66d54'][t.k%7];ctx.beginPath();ctx.arc(x,y-s*.18,s*.25,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#8b9eaa';ctx.lineWidth=Math.max(1,s*.12);ctx.beginPath();ctx.moveTo(x-s*.15,y+s*.54);ctx.lineTo(x-s*.19,y+s*.75);ctx.moveTo(x+s*.15,y+s*.54);ctx.lineTo(x+s*.19,y+s*.75);ctx.stroke();
    ctx.fillStyle=STRATEGIES[t.k].color;ctx.fillRect(x-s*.25,y-s*.4,s*.5,s*.15);
    if(t.id===state.selectedAgent){ctx.strokeStyle='#eff9df';ctx.lineWidth=1.5;ctx.strokeRect(x-s*.65,y-s*.65,s*1.3,s*1.6);}
  }
  if(moving&&state.view==='replay')frameHandle=requestAnimationFrame(animateArena);else frameHandle=null;
}
function showParticipant(id){
  const replay=state.mixed?.replay;if(!replay)return;const a=replay.agents[id];if(!a)return;state.selectedAgent=id;$('#participantId').value=id+1;
  const f=replay.frames[state.week].agents[id],names=['持續求職','履歷通過，等待 OA','OA 通過，等待 Onsite','本週進入 Onsite','已取得 Offer'];
  $('#participantInfo').innerHTML=`<strong style="color:${STRATEGIES[a.k].color}">#${String(id+1).padStart(3,'0')} ${STRATEGIES[a.k].name}</strong> · 技術 ${a.skill.toFixed(2)} · 背景 ${a.pedigree.toFixed(2)}<br>${names[f[2]]}${f[2]===4?` · 第 ${f[4]} 週上岸 · ${['BigTech','Tier-2','Startup / NonTech'][replay.firms[a.firm].tier]}`:''}${f[3]?` · 已被 ${f[3]} 家公司封鎖`:''}`;
}
function stopReplay(){clearTimeout(state.timer);state.playing=false;$('#playReplay').textContent='▶ 播放';}
function tickReplay(){if(!state.playing)return;if(state.week>=16){stopReplay();return;}state.week++;renderReplay();state.timer=setTimeout(tickReplay,Number($('#playSpeed').value));}
function toggleReplay(){if(state.playing){stopReplay();return;}if(!state.mixed)return;if(state.week>=16)state.week=0;state.playing=true;$('#playReplay').textContent='Ⅱ 暫停';renderReplay();state.timer=setTimeout(tickReplay,Number($('#playSpeed').value));}

function exportPayload(){if(state.view==='ecology')return {mode:'ecology',results:state.ecology};if(state.view==='sweep')return {mode:'sweep',...state.sweep};return {mode:'mixed',result:state.mixed};}
function download(ext){
  const payload=exportPayload();let content,mime;if(ext==='json'){content=JSON.stringify(payload,null,2);mime='application/json';}
  else {
    const plans=payload.mode==='mixed'?[{label:'混合錦標賽',result:state.mixed}]:payload.results;
    const keys=['scenario','strategy','seasons','seed','agents_per_season','win_rate','ci95_half_width','ats_rate','interview_to_offer','median_week','mean_utility','market_fill_rate','config_json'];
    const quote=x=>`"${String(x??'').replaceAll('"','""')}"`;
    const rows=plans.flatMap(p=>p.result.stats.filter(s=>s.n).map(s=>[p.label,STRATEGIES[s.id].name,p.result.seasons,p.result.config.seed,s.n/p.result.seasons,s.winRate,s.ci,s.atsRate,s.conversion,s.medianWeek,s.utility,p.result.fill,JSON.stringify(p.result.config)]));
    content='\uFEFF'+[keys,...rows].map(row=>row.map(quote).join(',')).join('\r\n');mime='text/csv;charset=utf-8';
  }
  const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=url;a.download=`na-tech-${payload.mode}-${currentResult().config.population}people-seed-${currentResult().config.seed}.${ext}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#exportDialog').close();
}

setForm(LARGE_CONFIG);
$('#methodContent').innerHTML=methodology();
$('#methodButton').onclick=$('#methodFooter').onclick=()=>$('#methodDialog').showModal();$('#closeMethod').onclick=()=>$('#methodDialog').close();
$('#exportButton').onclick=()=>$('#exportDialog').showModal();$('#closeExport').onclick=()=>$('#exportDialog').close();$('#downloadJSON').onclick=()=>download('json');$('#downloadCSV').onclick=()=>download('csv');
$$('dialog').forEach(d=>d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();}));
$$('.tab').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('#configForm').addEventListener('input',e=>{updateOutputs();if(e.target.name?.startsWith('mixWeight'))scheduleCompositionRefresh(600);else checkStale();});
for(const id of ['strategyCount','population','scaleOpenings'])$(`#${id}`).addEventListener('change',()=>scheduleCompositionRefresh());
for(const id of ['computeBackend','computeWorkers'])$(`#${id}`).addEventListener('change',()=>{mixedCache.clear();scheduleCompositionRefresh();});
$('#configForm').addEventListener('submit',e=>{e.preventDefault();startRun();});$('#cancelButton').onclick=stopRun;
$('#reset').onclick=()=>{setForm(LARGE_CONFIG);scheduleCompositionRefresh();toast('已重設為 12,000 人、12 種策略。');};
$('#equalMix').onclick=()=>{renderMixture(Array(12).fill(1));updateOutputs();scheduleCompositionRefresh();};
$('#replayFilter').onchange=()=>{renderReplay();$('.arena-wrap').scrollTop=0;};
$('#sweepKey').onchange=()=>{const key=$('#sweepKey').value;if(state.sweeps[key]){state.sweep=state.sweeps[key];setView('sweep');}else checkStale();};
$('#playReplay').onclick=toggleReplay;$('#weekSlider').oninput=e=>{stopReplay();state.week=Number(e.target.value);renderReplay();};
$('#playSpeed').onchange=()=>{if(state.playing){clearTimeout(state.timer);state.timer=setTimeout(tickReplay,Number($('#playSpeed').value));}};
$('#arena').onclick=e=>{const rect=e.currentTarget.getBoundingClientRect(),x=(e.clientX-rect.left)*1100/rect.width,y=(e.clientY-rect.top)*e.currentTarget.height/rect.height;let nearest=null,d=20;for(const t of targets){const p=positions.get(t.id),distance=Math.hypot(x-p.x,y-p.y);if(distance<d){d=distance;nearest=t;}}if(nearest){showParticipant(nearest.id);lastFrame=performance.now()-20;animateArena(performance.now());}};
$('#findParticipant').onclick=()=>{const id=Number($('#participantId').value)-1,population=state.mixed?.replay?.agents.length||0;if(!Number.isInteger(id)||id<0||id>=population){toast(`請輸入 1–${fmt(population)} 的參賽者編號。`);return;}state.selectedAgent=id;$('#replayFilter').value=String(state.mixed.replay.agents[id].k);renderReplay();const target=targets.find(t=>t.id===id);if(target)$('.arena-wrap').scrollTop=Math.max(0,target.y*$('#arena').clientWidth/1100-120);};
window.addEventListener('beforeunload',()=>{clearScheduledRefresh();if(state.worker)state.worker.terminate();});
function normalizeResult(r){r.config=validateConfig(r.config);return r;}
$('#classicBaseline').onclick=async()=>{const revision=++selectionRevision;stopRun();try{const response=await fetch('./baseline.json');if(!response.ok)throw Error('無法載入基準');const classic=normalizeResult(await response.json());if(revision!==selectionRevision)return;state.classic=classic;setForm(state.classic.config);applyMixed(state.classic);setView('mixed');$('#runStatus').textContent='已載入原始 700 人、7 策略、1,000 季基準';}catch(e){toast(e.message);}};
async function init(){await initLocalCompute();try{const response=await fetch('./large-baseline.json');if(!response.ok)throw Error('大型市場結果暫時無法讀取');const baseline=normalizeResult(await response.json());rememberMixed(baseline);if(!state.mixed&&!state.worker&&!state.compositionLinked){applyMixed(baseline);updateMeta();$('#runStatus').textContent=`已載入 ${fmt(baseline.config.population)} 人、${baseline.config.strategyCount} 策略、${baseline.seasons} 季結果`;}}catch(e){$('#resultMeta').textContent=e.message;$('#runStatus').textContent='請按執行，產生大型市場結果。';}
  try{const response=await fetch('./presets.json');if(response.ok){const presets=await response.json();for(const p of presets.ecology)normalizeResult(p.result);if(!state.ecology)state.ecology=presets.ecology;for(const [key,value] of Object.entries(presets.sweeps)){value.config=validateConfig(value.config);value.results.forEach(p=>normalizeResult(p.result));if(!state.sweeps[key])state.sweeps[key]=value;}if(!state.sweep)state.sweep=state.sweeps[$('#sweepKey').value];if(state.view==='ecology')renderEcology();if(state.view==='sweep')renderSweep();updateMeta();}}catch{/* Custom experiments remain available without bundled presets. */}
}
init();
