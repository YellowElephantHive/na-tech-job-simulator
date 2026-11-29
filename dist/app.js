import {VERSION,STRATEGIES,DEFAULT_CONFIG,LARGE_CONFIG,SWEEPS,validateConfig,marketSize,configuredMix,countsFromMix,sponsorshipCounts,referralLimit} from './engine.js';
import {LocalRunWorker} from './local-client.js';
import {BrowserRunWorker,browserWorkerLimits} from './browser-runner.js';
import {experimentPlans} from './experiments.js';
import {COHORT_LABELS,cohortStats,cohortPopulation,resultCSV} from './result-data.js';
import {avatar,pct,fmt,lineChart,legend,ENERGY_COLORS,methodology} from './visuals.js';
import {getLanguage,initLanguage,sourceText,translateText} from './i18n.js';
import {methodologyEnglish} from './methodology-en.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const state={view:'mixed',cohort:'all',selected:2,mixed:null,classic:null,ecology:null,sweep:null,sweeps:{},worker:null,week:0,playing:false,timer:null,utility:false,selectedAgent:null,runConfig:null,runMode:null,compositionLinked:false,local:null};
const selectedStats=r=>cohortStats(r,state.cohort);
const needsSponsor=(a,r)=>a.needsSponsor??(validateConfig(r.config).visaShare===1);
const mixedCache=new Map();
let refreshTimer=null,selectionRevision=0;
const configKey=c=>JSON.stringify(validateConfig(c));
function rememberMixed(r){if(r.version!==VERSION)return;const key=configKey(r.config);mixedCache.delete(key);mixedCache.set(key,r);if(mixedCache.size>4)mixedCache.delete(mixedCache.keys().next().value);}
function applyMixed(r){rememberMixed(r);state.mixed=r;state.week=0;state.selectedAgent=null;positions.clear();renderMixed();}
const RUN_NAMES={mixed:'混合錦標賽',ecology:'市場生態',sweep:'敏感度分析'};
function syncRunLabel(){const mode=state.view==='replay'?'mixed':state.view;$('#runLabel').textContent=state.worker?`運算中 · ${RUN_NAMES[state.runMode]}`:{mixed:'執行混合錦標賽',ecology:'執行 5 組生態實驗',sweep:'執行參數掃描'}[mode];}
function executionName(execution){return execution.backend==='browser-cpu'?'瀏覽器 CPU':execution.backend==='metal'?'Metal':'本機 CPU';}
function initBrowserCompute(){const limits=browserWorkerLimits();$('#browserWorkers').innerHTML=Array.from({length:limits.maxWorkers},(_,i)=>`<option value="${i+1}">${i+1} 個並行招募季</option>`).join('');$('#browserWorkers').value=limits.recommendedWorkers;}
const computeOptions=()=>({backend:$('#computeBackend').value,workers:Number($('#computeWorkers').value)});
function showComputeReady(){const c=state.local;if(c)$('#computeInfo').textContent=computeOptions().backend==='metal'?`${c.device} · Metal 已連線`:'本機 CPU 引擎已連線';}
async function initLocalCompute(){
  if(!['localhost','127.0.0.1'].includes(location.hostname))return;
  try{const response=await fetch('./api/capabilities');if(!response.ok)return;const capabilities=await response.json();if(!capabilities.local)return;state.local=capabilities;$('#localCompute').hidden=false;$('#browserCompute').hidden=true;$('#computeBackend').innerHTML=(capabilities.metal?'<option value="metal">Metal GPU ＋ 多核心 CPU</option>':'')+'<option value="cpu">多核心 CPU</option>';$('#computeWorkers').innerHTML=Array.from({length:capabilities.maxWorkers},(_,i)=>`<option value="${i+1}">${i+1} 個並行招募季</option>`).join('');$('#computeWorkers').value=capabilities.recommendedWorkers;$('#computeInfo').textContent=capabilities.metal?`${capabilities.device} · Metal 已就緒`:'本機 CPU 引擎已就緒';}catch{}
}
const percentKeys=['referralShare','visaShare','aiPenetration','aiReduction','exploration','detectOnsite','detectOA','ghostRate','sponsorBig','sponsorTier2','sponsorSmall'];
function setForm(input){const c=validateConfig(input);for(const key of Object.keys(c)){const el=$(`#${key}`);if(!el)continue;if(el.type==='checkbox')el.checked=c[key];else el.value=percentKeys.includes(key)?Math.round(c[key]*100):key==='inflation'?Math.round(c[key]*1000):c[key];}renderMixture(c.mixture);updateOutputs();}
function readConfig(){const c={...DEFAULT_CONFIG};for(const el of $('#configForm').elements){if(!el.name||el.name.startsWith('mixWeight'))continue;c[el.name]=el.type==='checkbox'?el.checked:percentKeys.includes(el.name)?Number(el.value)/100:el.name==='inflation'?Number(el.value)/1000:Number(el.value);}c.mixture=STRATEGIES.map(s=>Number($(`#weight-${s.id}`).value));return validateConfig(c);}
function renderMixture(weights){$('#mixControls').innerHTML=STRATEGIES.map(s=>`<div class="mix-row" data-mix-id="${s.id}"><label for="weight-${s.id}" style="color:${s.color}">${s.short}</label><input id="weight-${s.id}" name="mixWeight${s.id}" type="number" min="0" max="1000" step="1" value="${weights[s.id]}" aria-label="${s.name}權重"><output id="mix-count-${s.id}"></output></div>`).join('');}
function updateOutputs(){for(const el of $$('#configForm input[type=range]')){const output=$(`output[for="${el.id}"]`);output.textContent=el.id==='capacity'?`${el.value} 份`:el.id==='inflation'?(Number(el.value)/1000).toFixed(3):`${el.value}%`;el.style.setProperty('--fill',`${(el.value-el.min)/(el.max-el.min)*100}%`);}
  const n=Number($('#population').value),count=Number($('#strategyCount').value),market=marketSize({population:n,scaleOpenings:$('#scaleOpenings').checked});
  $('#marketPreview').textContent=`${fmt(n)} 人 · ${fmt(market.firms)} 個職缺 · 原始 ${fmt(market.baseHC)} HC`;
  $('#marketFoot').innerHTML=`${fmt(n)} 位參賽者 · ${fmt(market.firms)} 個職缺<br>每季 ${$('#weeks').value} 週 · 每週 100 點精力`;
  $('#heroWeeks').textContent=$('#weeks').value;
  const referralMode=Number($('#referralMode').value),shareLimit=Number($('#referralShare').value)/100;
  $('#referralShare').disabled=!referralMode;
  const reviewCaps=[1.5,1,.75].map(m=>Math.max(1,Math.round(Number($('#capacity').value)*m)));
  $('#referralHint').textContent=referralMode?`大／中／小公司每週共 ${reviewCaps.join('／')} 個處理名額，其中內推最多 ${reviewCaps.map(c=>referralLimit(c,shareLimit)).join('／')} 份。25% 為模型起點，可用 10／25／50% 比較。`:'舊版：公開池有容量上限，內推另走 85% 可見度通道。';
  const delayed=Number($('#timingMode').value),reply=Number($('#responseWeeks').value),loop=Number($('#interviewWeeks').value),offer=Number($('#offerDelayWeeks').value);
  for(const id of ['responseWeeks','interviewWeeks','offerDelayWeeks'])$('#'+id).disabled=!delayed;
  $('#timingHint').textContent=delayed?`回覆 ${Math.max(1,reply-1)}–${reply+2} 週；面試流程 ${Math.max(2,loop-1)}–${loop+1} 週；決策 ${offer}–${offer+1} 週。各申請獨立抽樣。`:'舊版對照：當週審閱、下週 OA、再下週 Onsite 並決策。';
  const weights=STRATEGIES.map(s=>s.id<count?Math.max(0,Number($(`#weight-${s.id}`).value)||0):0),sum=weights.reduce((a,b)=>a+b,0),counts=sum?countsFromMix(n,weights):Array(12).fill(0);
  $$('[data-mix-id]').forEach(row=>row.hidden=Number(row.dataset.mixId)>=count);
  const share=Number($('#visaShare').value)/100,required=sponsorshipCounts(counts,share),totalRequired=Math.round(n*share);
  $('#visaPreview').textContent=`需贊助 ${fmt(totalRequired)} 人 · 不需 ${fmt(n-totalRequired)} 人`;
  STRATEGIES.forEach(s=>{$(`#mix-count-${s.id}`).textContent=sum?`${pct(weights[s.id]/sum,1)} · ${fmt(counts[s.id])} 人（需贊助 ${fmt(required[s.id])}）`:'—';});
  $('#heroEyebrow').textContent=`${count===7?'SEVEN':'TWELVE'} STRATEGIES. A BIGGER JOB MARKET.`;
  $('#heroCopy').textContent=`${count} 種固定打法，${fmt(n)} 人。改變市場組成，看看誰能把機會變成 Offer。`;
  $('#mixSummary').textContent=`${weights.filter(w=>w>0).length} 種參賽`;
}
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;setTimeout(()=>{$('#toast').hidden=true;},3500);}
function currentResult(){return state.view==='ecology'?state.ecology?.[0]?.result:state.view==='sweep'?state.sweep?.results?.[0]?.result:state.mixed;}
function compositionKey(c){return JSON.stringify([c.population,c.strategyCount,c.scaleOpenings,c.visaShare,c.weeks,c.timingMode,c.responseWeeks,c.interviewWeeks,c.offerDelayWeeks,c.referralMode,c.referralShare,c.capacity,countsFromMix(c.population,configuredMix(c))]);}
function compositionMismatch(){
  const r=currentResult();if(!r)return true;
  try{return compositionKey(readConfig())!==compositionKey(validateConfig(state.view==='sweep'?state.sweep.config:r.config));}catch{return true;}
}
function syncResultVisibility(){
  const r=currentResult(),mode=state.view==='replay'?'mixed':state.view;
  const pending=(state.compositionLinked&&compositionMismatch())||(!r&&((state.worker&&state.runMode===mode)||refreshTimer));
  $$('.view').forEach(el=>el.hidden=pending||el.id!==`${state.view}View`);
  $('#metrics').hidden=pending;$('#resultMeta').hidden=pending;$('#resultPending').hidden=!pending;$('#exportButton').disabled=!r||pending;
  if(pending){$('#pendingTitle').textContent=refreshTimer?'準備更新市場組成':state.worker?'正在更新市場組成':'市場組成尚未更新';$('#pendingStatus').textContent=sourceText($('#runStatus'));}
}
function checkStale(){syncResultVisibility();const r=currentResult();$('#staleBanner').textContent='下方結果使用不同設定；請執行實驗，套用左側的市場條件。';if(!r||!$('#resultPending').hidden){$('#staleBanner').hidden=true;return;}try{const c=readConfig(),base=validateConfig(state.view==='sweep'?state.sweep.config:r.config);if(r.version!==VERSION)$('#staleBanner').textContent=`這是歷史模型 v${r.version} 的結果；重新執行將使用模型 v${VERSION}。`;$('#staleBanner').hidden=r.version===VERSION&&configKey(c)===configKey(base)&&(state.view!=='sweep'||state.sweep.key===$('#sweepKey').value);}catch{$('#staleBanner').hidden=false;}}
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
  if(!r){$('#resultMeta').textContent='尚未執行此組實驗 · 左側設定會套用到所有情境';$('#metrics').innerHTML='';$('#cohortSummary').textContent='選擇要比較的族群';checkStale();return;}
  const scenarios=state.view==='ecology'?state.ecology.length:state.view==='sweep'?state.sweep.results.length:1;
  const market=marketSize(validateConfig(r.config)),active=r.stats.filter(s=>s.n),required=cohortPopulation(r,'required'),free=cohortPopulation(r,'unrestricted');
  $('#cohortSummary').textContent=`${COHORT_LABELS[state.cohort]} ${fmt(cohortPopulation(r,state.cohort))} 人 · 需贊助 ${fmt(required)} / 不需 ${fmt(free)}${scenarios>1?'（首個情境）':''}`;
  $('#resultMeta').innerHTML=`<span class="meta-dot"></span><span>${scenarios>1?`${scenarios} 個情境 × `:''}${fmt(r.seasons)} 個招募季已完成</span><span>${fmt(r.config.population)} 人 · ${active.length} 種策略${scenarios>1?'（首個情境）':''}</span><span>SEED ${r.config.seed}</span><span>${r.config.weeks??16} 週 · ${r.config.timingMode?'含招募等待':'快速流程'}</span><span>${state.view==='sweep'&&state.sweep.key==='visaShare'?'需贊助比例掃描 10–50%':`需贊助 ${pct(r.config.visaShare,0)}`}</span><span>${state.view==='sweep'&&state.sweep.key==='referralShare'?'內推容量掃描 10／25／50% · 共用容量':r.config.referralMode?`內推上限 ${pct(r.config.referralShare,0)} · 共用容量`:'內推無公司上限'}</span><span>模型 v${r.version}${r.version!==VERSION?' · 歷史結果':''}</span>${r.execution?`<span>${!state.local&&r.execution.backend!=='browser-cpu'?'預先計算 · ':''}${executionName(r.execution)} · ${r.execution.workers} 並行${r.execution.cacheHit?' · 快取':''}</span>`:'<span>瀏覽器 CPU</span>'}`;
  const metric=(label,value,unit,hint,icon)=>`<div class="metric"><div class="metric-label"><span>${label}</span><span class="metric-icon">${icon}</span></div><strong class="metric-value">${value}<small>${unit}</small></strong><span class="metric-hint">${hint}</span></div>`;
  $('#metrics').innerHTML=metric('全市場參賽者',fmt(r.config.population),'人',`需贊助 ${fmt(required)} · 不需 ${fmt(free)}`,'♙')+metric('獨立招募季',fmt(r.seasons),'季',scenarios>1?`${scenarios} 個情境，逐一重跑`:'同一制度，重複獨立實驗','◷')+metric('公布職缺名額',fmt(r.avgHC),'HC',`${fmt(market.firms)} 個職缺 · 原始 ${fmt(market.baseHC)} HC${scenarios>1?'（首組）':''}`,'▦')+metric('全市場填補率',pct(r.fill),'',scenarios>1?'首個情境 · 含兩群錄用':`平均 ${r.avgHires.toFixed(1)} 人上岸 · 含兩群`,'◉');
  checkStale();
}
function renderReferralComparison(r){
  const study=state.referralStudy,omit=new Set(['mixture','seasons','seed','referralMode','referralShare']);
  const matches=study&&study.version===r.version&&state.cohort==='required'&&Object.keys(study.config).filter(k=>!omit.has(k)).every(k=>JSON.stringify(study.config[k])===JSON.stringify(r.config[k]));
  $('#referralComparison').hidden=!matches;if(!matches)return;
  $('#referralComparisonContent').innerHTML=`<p>固定海投 20%、作弊 1%、內推刷題 70%，其他九種策略各 1%。下表使用相同市場參數，觀察需贊助者；與下方目前比例的結果分開比較。</p><div class="comparison-table-wrap"><table><thead><tr><th>內推上限</th><th>內推＋刷題</th><th>最佳其他策略</th><th>招募季</th></tr></thead><tbody>${study.policies.map(p=>`<tr><th>${p.label}</th><td>${pct(p.hybrid.winRate,2)} <small>±${(p.hybrid.ci*100).toFixed(2)} pp</small></td><td>${STRATEGIES[p.challenger.id].name} ${pct(p.challenger.winRate,2)} <small>±${(p.challenger.ci*100).toFixed(2)} pp</small></td><td>${fmt(p.seasons)}</td></tr>`).join('')}</tbody></table></div><p class="panel-note">± 為 95% 模擬區間。舊版內推不占公開池容量；新版兩者共用公司總容量。這是固定組成的回歸測試，沒有重估長期均衡比例。</p>`;
}
function renderReferralEvolution(r){
  const study=state.evolutionStudy,omit=new Set(['mixture','seasons','seed']);
  const matches=study&&study.version===r.version&&state.cohort==='required'&&Object.keys(study.config).filter(k=>!omit.has(k)).every(k=>JSON.stringify(study.config[k])===JSON.stringify(r.config[k]));
  $('#referralEvolution').hidden=!matches;if(!matches)return;
  const unchanged=study.candidate.every((v,k)=>v===study.previous[k]),free=STRATEGIES.filter(s=>![0,5].includes(s.id));
  const series=free.map(s=>({name:s.name,color:s.color,values:study.rounds.map(r=>r.shares[s.id]/100)}));
  const labels=study.rounds.map(r=>String(r.round));
  const candidate=STRATEGIES.filter(s=>study.candidate[s.id]>0).map(s=>`${s.short} ${study.candidate[s.id]}%`).join('、');
  $('#referralEvolutionContent').innerHTML=`<p class="evolution-outcome">${unchanged?'終點比例與無上限時相同':'加入上限後，候選終點比例改變'}：${candidate}。</p><p>十種可移動策略各從 7.9% 開始，依需贊助者勝率移動；海投固定 20%、作弊固定 1%。完成 ${study.rounds.length} 輪、${fmt(study.learningSeasons)} 個學習招募季。</p><div class="evolution-chart">${lineChart(series,labels,{height:260,yLabel:'可移動策略的全市場人口占比',maxY:.8})}</div><div class="legend">${legend(free.map(s=>s.id))}</div><p class="panel-note">橫軸為策略更新輪次，不是求職週數。曲線呈現每輪開始的比例；學習期間各保留 ${study.floor}% 探索人口，候選終點移除探索保底。下方為最後八輪平均與另行驗證的候選比例。</p><details class="evolution-breakdown"><summary>查看十二種策略的起點與終點比例</summary><div class="comparison-table-wrap"><table><thead><tr><th>策略</th><th>開始</th><th>學習末段平均</th><th>候選終點</th><th>無上限時終點</th></tr></thead><tbody>${STRATEGIES.map(s=>`<tr><th style="color:${s.color}">${s.name}</th><td>${study.rounds[0].shares[s.id].toFixed(1)}%</td><td>${study.status.mean[s.id].toFixed(2)}%</td><td>${study.candidate[s.id].toFixed(1)}%</td><td>${study.previous[s.id].toFixed(1)}%</td></tr>`).join('')}</tbody></table></div></details><p class="panel-note">候選與其他策略回歸測試合計 ${fmt(study.validationSeasons)} 季；完全相同的模型、參數與 seed 沿用已驗證結果。本次新增計算 ${fmt(study.newSeasons)} 季。曲線是本次保存的演化實驗；左側執行按鈕仍會模擬目前比例的混合賽。</p>`;
}
function renderMixed(){
  const r=state.mixed;if(!r)return;
  renderReferralEvolution(r);
  renderReferralComparison(r);
  const refs=r.stats.reduce((n,s)=>n+(s.referrals||0),0),processed=r.stats.reduce((n,s)=>n+(s.referralProcessed||0),0);
  $('#referralMarketSummary').hidden=r.stats[0].referrals==null;
  $('#referralMarketSummary').textContent=r.config.referralMode?`全市場內推：每季 ${fmt(refs/r.seasons)} 件，取得處理名額 ${fmt(processed/r.seasons)} 件；超額未處理 ${fmt((refs-processed)/r.seasons)} 件（${pct(refs?(refs-processed)/refs:null)}）。`:'舊版對照：內推沒有公司端處理上限；仍保留個人代幣限制。';
  const stats=selectedStats(r),ranked=stats.filter(s=>s.n).slice().sort((a,b)=>b.winRate-a.winRate),top=ranked[0],runner=ranked[1];
  if(!top){$('#decision').innerHTML=`<div><h2>此情境沒有${COHORT_LABELS[state.cohort]}者</h2><p>請切換觀察族群，或調整左側需要贊助者比例。</p></div>`;for(const id of ['ranking','strategyDetail','timelineChart','timelineLegend','roster'])$('#'+id).innerHTML='';$('#rosterHeading').textContent='此族群沒有參賽者';return;}
  const s=STRATEGIES[top.id];if(!stats[state.selected]?.n)state.selected=top.id;
  const overlap=runner&&top.ci!=null&&runner.ci!=null&&top.winRate-top.ci<=runner.winRate+runner.ci;
  $('#decision').innerHTML=`${avatar(top.id)}<div><p class="decision-kicker">${COHORT_LABELS[state.cohort]} · 這組條件下的領先策略</p><h2>${s.name}</h2><p>${!runner?'此族群僅有一種參賽策略。':overlap?`與${STRATEGIES[runner.id].short}的區間重疊，可再看敏感度比較。`:`領先${STRATEGIES[runner.id].short} ${((top.winRate-runner.winRate)*100).toFixed(1)} 個百分點。${s.tagline}`}</p></div><div class="decision-number">${pct(top.winRate)}<small>${r.config.weeks??16} 週內取得 Offer · ${COHORT_LABELS[state.cohort]}</small></div>`;
  const series=state.cohort==='all'?[...ranked,...cohortStats(r,'required'),...cohortStats(r,'unrestricted')]:ranked;
  const max=Math.min(1,Math.max(.05,...series.filter(x=>x.n).map(x=>x.winRate+(x.ci||0)))*1.13);
  const track=(x,color)=>`<div class="rank-track"><div class="rank-fill" style="background:${color};width:${(x.winRate||0)/max*100}%"></div>${x.ci==null?'':`<span class="rank-ci" style="left:${Math.max(0,x.winRate-x.ci)/max*100}%;width:${(Math.min(1,x.winRate+x.ci)-Math.max(0,x.winRate-x.ci))/max*100}%"></span>`}</div>`;
  $('#ranking').innerHTML=ranked.map((x,i)=>`<button class="rank-row ${x.id===state.selected?'selected':''}" data-strategy="${x.id}" aria-pressed="${x.id===state.selected}"><span class="rank-number">${String(i+1).padStart(2,'0')}</span>${avatar(x.id)}<div class="rank-main"><div class="rank-title"><span>${STRATEGIES[x.id].name}</span></div>${state.cohort==='all'?['required','unrestricted'].map(key=>{const g=cohortStats(r,key)[x.id];return `<div class="cohort-bar ${key}" title="${COHORT_LABELS[key]} ${fmt(g.n/r.seasons)} 人；${g.ci==null?'無區間':`95% 區間 ±${(g.ci*100).toFixed(1)} pp`}"><span>${COHORT_LABELS[key]}</span>${track(g,key==='required'?'#e0ba87':'#62c5cf')}<b>${pct(g.winRate)}</b></div>`;}).join(''):track(x,STRATEGIES[x.id].color)}</div><span class="rank-value">${pct(x.winRate)}<small>${state.cohort==='all'?'全體 · ':''}${x.ci==null?'單季結果':`±${(x.ci*100).toFixed(1)} pp`}</small></span></button>`).join('');
  renderDetail();const active=stats.filter(x=>x.n).map(x=>x.id);
  $('#timelineEyebrow').textContent=`THE ${r.config.weeks??16}-WEEK JOURNEY`;
  $('#timelineChart').innerHTML=lineChart(stats.filter(x=>x.n).map(x=>({name:STRATEGIES[x.id].name,color:STRATEGIES[x.id].color,values:x.weekly})),Array.from({length:r.config.weeks??16},(_,i)=>`W${i+1}`),{yLabel:COHORT_LABELS[state.cohort]+' Offer 勝率'});
  $('#timelineLegend').innerHTML=legend(active);$('#rosterHeading').textContent=`${COHORT_LABELS[state.cohort]} · ${active.length} 種參賽策略`;
  const population=cohortPopulation(r,state.cohort);
  $('#roster').innerHTML=active.map(k=>STRATEGIES[k]).map(s=>`<button class="roster-card ${s.id===state.selected?'selected':''}" style="--role-color:${s.color}" data-strategy="${s.id}" aria-pressed="${s.id===state.selected}">${avatar(s.id)}<strong>${s.name}</strong><small>${fmt(stats[s.id].n/r.seasons)} 人 · ${pct(stats[s.id].n/r.seasons/population,1)}</small><small>每週 ≤ ${s.apps} 份</small><div class="energy-mini" aria-label="精力 ${s.energy.join('/')} 點">${s.energy.map((v,i)=>`<i style="width:${v}%;background:${ENERGY_COLORS[i]}"></i>`).join('')}</div></button>`).join('');
  $$('[data-strategy]').forEach(b=>b.addEventListener('click',()=>{state.selected=Number(b.dataset.strategy);renderMixed();}));
}
function renderDetail(){
  const r=state.mixed,s=STRATEGIES[state.selected],x=selectedStats(r)[state.selected];if(!x?.n){$('#strategyDetail').textContent='此族群沒有這種策略的參賽者。';return;}
  const steps=[['投遞',x.applications],['簽證通過',x.applications-x.visaRejected],[r.config.timingMode?'OA 邀請':'ATS 通過',x.ats],['OA 通過',x.oa],['Onsite',x.onsite],['接受 Offer',x.wins]];
  $('#strategyDetail').innerHTML=`<div class="strategy-identity">${avatar(s.id)}<div><h3>${s.name}</h3><p>${COHORT_LABELS[state.cohort]} · ${fmt(x.n/r.seasons)} 人／季</p></div></div><div class="funnel">${steps.map(([label,n])=>`<div class="funnel-row"><span>${label}</span><div class="funnel-track"><div class="funnel-bar" style="background:${s.color};width:${x.applications?Math.sqrt(n/x.applications)*100:0}%"></div></div><span class="funnel-value">${fmt(n/r.seasons)}</span></div>`).join('')}</div><p class="visa-rejection">簽證門檻擋下 ${fmt(x.visaRejected/r.seasons)} 件／季 · ${pct(x.applications?x.visaRejected/x.applications:null)} 的投遞</p>${x.referrals==null?'':`<p class="visa-rejection">內推 ${fmt(x.referrals/r.seasons)} 件／季 · 取得處理名額 ${fmt(x.referralProcessed/r.seasons)} 件 · 超額未處理 ${fmt((x.referrals-x.referralProcessed)/r.seasons)} 件（${pct(x.referrals?(x.referrals-x.referralProcessed)/x.referrals:null)}）</p>`}<p class="panel-note">平均每季件數 · 被簽證擋下仍消耗投遞額度 · 長度以平方根縮放</p><div class="detail-stats"><div><span>${r.config.timingMode?'OA 邀請':'ATS 通過'}／全部投遞</span><b>${pct(x.atsRate,3)}</b></div><div><span>Offer／Onsite 次數</span><b>${pct(x.conversion)}</b></div><div><span>成功者上岸中位週</span><b>${x.medianWeek??'—'}${x.medianWeek?'<small> 週</small>':''}</b></div></div><p class="panel-note">從本季開始計時，僅統計期限內成功者。${x.populationMedianWeek?`全體有一半上岸：第 ${x.populationMedianWeek} 週。`:`全體尚未達 50% 上岸（觀察 ${r.config.weeks??16} 週）。`}</p>${x.pendingAtEnd==null?'':`<p class="visa-rejection">期末仍在流程中 ${fmt(x.pendingAtEnd/r.seasons)} 人／季 · 尚未計為上岸<br>正向回覆平均等待 ${x.meanResponseWeeks==null?'—':x.meanResponseWeeks.toFixed(1)} 週 · 成功那份申請至接受 Offer 平均 ${x.meanApplicationWeeks==null?'—':x.meanApplicationWeeks.toFixed(1)} 週</p>`}<p class="strategy-blurb">${s.desc}</p><div class="energy-breakdown">${['投遞','刷題','內推','作品／客製'].map((l,i)=>`<span><i style="background:${ENERGY_COLORS[i]}"></i>${l} ${s.energy[i]}</span>`).join('')}</div><label class="utility-control"><input type="checkbox" id="utilityToggle" ${state.utility?'checked':''}>同時觀察經濟效用</label><div id="utilityResult" class="utility-result" ${state.utility?'':'hidden'}>平均效用 <strong>${x.utility.toFixed(1)}</strong> · 平均疲勞 ${(x.burnout/x.n).toFixed(1)} · 每人被偵測 ${(x.detected/x.n).toFixed(2)} 次<br>Offer 主排行保持不變。</div>`;
  $('#utilityToggle').addEventListener('change',e=>{state.utility=e.target.checked;$('#utilityResult').hidden=!state.utility;});
}
function emptyExperiment(type){return `<div class="empty-experiment"><div class="empty-avatars">${(type==='ecology'?[0,3,4,2]:[1,2,3,4]).map(k=>avatar(k)).join('')}</div><h3>${type==='ecology'?'個人最優，會是市場最優嗎？':'讓排行榜接受另一種市場的考驗。'}</h3><p>${type==='ecology'?'把市場換成單一策略，再讓少數異類進場。看誰能從擁塞中找到機會。':'每個點保留相同能力分布與策略，只有選定的市場變數改變。'}</p><button class="run-button inline-run">${type==='ecology'?'執行 5 組生態實驗':'執行參數掃描'}</button></div>`;}
function renderEcology(){
  if(!state.ecology){$('#ecologyContent').innerHTML=emptyExperiment('ecology');$('#ecologyContent .inline-run').onclick=()=>startRun('ecology');return;}
  const results=state.ecology;
  $('#ecologyContent').innerHTML=`<div class="ecology-grid">${results.map(p=>{const r=p.result,active=selectedStats(r).filter(x=>x.n),wins=active.reduce((n,x)=>n+x.wins,0),weeks=active.reduce((n,x)=>n+(x.meanWeek||0)*x.wins,0)/Math.max(1,wins);return `<section class="panel eco-card"><div class="eco-avatars">${active.map(x=>avatar(x.id)).join('')}</div><h3>${p.label}</h3><small>${COHORT_LABELS[state.cohort]} · ${active.length?active.map(x=>`${STRATEGIES[x.id].short} ${fmt(x.n/r.seasons)} 人`).join(' · '):'此族群沒有參賽者'}</small><div class="fill-value">${pct(r.fill)}</div><div class="eco-mini" role="img" aria-label="全市場填補率 ${pct(r.fill)}"><span style="width:${r.fill*100}%;background:var(--lime)"></span><span style="width:${(1-r.fill)*100}%;background:var(--line)"></span></div><small>全市場填補率 · 含兩群 ${r.fillCI==null?'':`±${(r.fillCI*100).toFixed(1)} pp`}</small><div class="eco-row"><span>${COHORT_LABELS[state.cohort]}平均上岸週數</span><b>${wins?weeks.toFixed(1)+' 週':'—'}</b></div>${active.map(x=>`<div class="eco-row"><span style="color:${STRATEGIES[x.id].color}">${STRATEGIES[x.id].short}勝率</span><b>${pct(x.winRate)}</b></div>${state.cohort==='all'?`<small>需贊助 ${pct(cohortStats(r,'required')[x.id].winRate)} · 不需 ${pct(cohortStats(r,'unrestricted')[x.id].winRate)}</small>`:''}`).join('')}</section>`;}).join('')}</div><section class="panel"><div class="panel-head"><h2>${COHORT_LABELS[state.cohort]} · 少數策略的入侵紅利</h2></div>${results.filter(p=>p.id.includes('Invasion')).map(p=>{const stats=selectedStats(p.result),resident=stats[0],inv=stats.find(x=>x.n&&x.id!==0);if(!resident.n||!inv)return '<p>此情境的選定族群不足以比較兩種策略。</p>';const gap=(inv.winRate-resident.winRate)*100;return `<div class="sweep-insight">${STRATEGIES[inv.id].name}的 Offer 勝率為 <strong>${pct(inv.winRate)}</strong>，比同場、同簽證身分的海投王${gap>=0?'高':'低'} <strong>${Math.abs(gap).toFixed(1)} 個百分點</strong>。</div>`;}).join('')}<p class="panel-note">入侵比例固定為全市場 90／10；上岸週數只包含所選族群的成功者。填補率包含兩群錄用。</p></section>`;
}
function renderSweep(){
  if(!state.sweep){$('#sweepContent').innerHTML=emptyExperiment('sweep');$('#sweepContent .inline-run').onclick=()=>startRun('sweep');return;}
  const {results,key}=state.sweep,active=STRATEGIES.filter(s=>results.some(p=>selectedStats(p.result)[s.id].n));
  if(!active.length){$('#sweepContent').innerHTML='<section class="panel">這些情境沒有選定族群的參賽者，請切換觀察族群。</section>';return;}
  const winners=results.map(p=>selectedStats(p.result).filter(s=>s.n).sort((a,b)=>b.winRate-a.winRate)[0]?.id),unique=[...new Set(winners.filter(id=>id!==undefined))];
  $('#sweepContent').innerHTML=`<section class="panel"><div class="panel-head"><div><p class="eyebrow">SENSITIVITY SWEEP</p><h2>${SWEEPS[key].name}</h2></div><span class="chart-unit">${COHORT_LABELS[state.cohort]} · Offer 勝率</span></div>${lineChart(active.map(s=>({name:s.name,color:s.color,values:results.map(p=>{const x=selectedStats(p.result)[s.id];return x.n?x.winRate:null;})})),results.map(p=>p.label),{height:300})}<div class="legend">${legend(active.map(s=>s.id))}</div><div class="sweep-insight">${unique.length===1?`<strong>${STRATEGIES[unique[0]].name}</strong>在有參賽者的設定中都取得最高平均勝率。`:`領先策略會隨參數變動：${unique.map(k=>`<strong>${STRATEGIES[k].name}</strong>`).join('、')}分別在不同設定領先。`}</div><p class="panel-note">${COHORT_LABELS[state.cohort]}的分組勝率；— 代表沒有參賽者。± 為 95% 區間。</p><div class="table-wrap"><table class="data-table"><thead><tr><th>策略 / ${SWEEPS[key].name}</th>${results.map(p=>`<th>${p.label}</th>`).join('')}</tr></thead><tbody>${active.map(s=>`<tr><td style="color:${s.color}">${s.name}</td>${results.map((p,i)=>{const x=selectedStats(p.result)[s.id];return `<td class="${winners[i]===s.id?'winner':''}">${x.n?pct(x.winRate):'—'}${x.ci==null?'':`<br><small>±${(x.ci*100).toFixed(1)} pp</small>`}</td>`;}).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}
function setView(view){
  if(view!=='replay')stopReplay();state.view=view;
  $$('.tab').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $$('.view').forEach(el=>el.hidden=el.id!==`${view}View`);
  syncRunLabel();
  if(view==='mixed')renderMixed();if(view==='ecology')renderEcology();if(view==='sweep')renderSweep();if(view==='replay')renderReplay();updateMeta();
  if(state.compositionLinked&&!state.worker&&refreshTimer===null&&compositionMismatch())syncCompositionSelection();
}
function startRun(mode=state.view==='replay'?'mixed':state.view){
  clearScheduledRefresh();$('#cancelButton').hidden=!state.worker;
  if(state.worker){toast('目前實驗正在運算，可先停止再開始另一組。');return;}
  let config;try{config=readConfig();}catch(e){toast(e.message);return;}
  const sweepKey=$('#sweepKey').value;
  if(mode==='sweep'&&sweepKey==='referralShare'){config.referralMode=1;$('#referralMode').value='1';updateOutputs();}
  const plans=experimentPlans({config,mode,sweepKey});
  stopReplay();state.runConfig={...config};state.runMode=mode;
  let worker;try{worker=state.local?new LocalRunWorker(computeOptions()):new BrowserRunWorker({workers:Number($('#browserWorkers').value)});}catch(e){toast(`無法啟動模擬：${e.message}`);return;}
  state.worker=worker;syncRunLabel();$('#runButton').disabled=true;$('#cancelButton').hidden=false;$('#progressTrack').hidden=false;$('#progressBar').style.width='0%';$('#runStatus').textContent='正在建立市場與參賽者…';checkStale();
  if(state.local)$('#computeInfo').textContent='正在連線本機運算服務…';
  const start=performance.now();
  const clean=()=>{worker.terminate();state.worker=null;syncRunLabel();$('#runButton').disabled=false;$('#cancelButton').hidden=true;$('#progressTrack').hidden=true;};
  worker.onmessage=({data})=>{
    if(state.worker!==worker)return;
    if(data.type==='connected')showComputeReady();
    if(data.type==='progress'){const elapsed=(performance.now()-start)/1000,remaining=data.done>4?Math.max(0,elapsed*(data.total/data.done-1)):null;$('#progressBar').style.width=`${data.done/data.total*100}%`;$('#runStatus').textContent=`${RUN_NAMES[mode]} · ${mode==='sweep'?SWEEPS[sweepKey].name+' ':''}${data.label} · 共 ${plans.length} 個情境 · 已完成 ${(data.done/data.total*100).toFixed(1)}% · ${fmt(data.done)} / ${fmt(data.total)} 季${remaining==null?'':` · 約剩 ${Math.ceil(remaining)} 秒`}`;syncResultVisibility();}
    if(data.type==='done'){
      clean();if(mode==='mixed'){applyMixed(data.results[0].result);}else if(mode==='ecology')state.ecology=data.results;else {state.sweep={key:sweepKey,config,results:data.results};state.sweeps[sweepKey]=state.sweep;$('#sweepKey').value=sweepKey;}
      $('#runStatus').textContent=data.execution?.cacheHit?'已載入本機快取 · 結果已更新':`完成 · ${((performance.now()-start)/1000).toFixed(1)} 秒${data.execution?` · ${executionName(data.execution)} / ${data.execution.workers} 核`:''} · 結果已更新`;
      setView(state.view);toast('實驗完成，結果已更新。');
    }
    if(data.type==='error'){clean();$('#runStatus').textContent=`運算失敗：${data.message}`;toast(data.message);checkStale();}
  };
  worker.onerror=e=>{if(state.worker!==worker)return;clean();const message=e.message||'無法載入模擬引擎。';$('#runStatus').textContent=message;if(e.code==='LOCAL_CONNECTION_FAILED'||e.code==='LOCAL_STREAM_INTERRUPTED')$('#computeInfo').textContent='本機服務未連線 · 請重新啟動 Start Local.command';toast(message);checkStale();};
  worker.postMessage({config,mode,sweepKey,modelVersion:VERSION});
}
function stopRun(){const active=state.worker||refreshTimer!==null;clearScheduledRefresh();if(!active)return;if(state.worker){state.worker.onmessage=null;state.worker.onerror=null;state.worker.terminate();state.worker=null;}syncRunLabel();$('#runButton').disabled=false;$('#cancelButton').hidden=true;$('#progressTrack').hidden=true;$('#runStatus').textContent='已停止 · 可重新執行或調整市場組成';checkStale();}

// Replay is the recorded first season. Positions interpolate between actual weekly states.
const positions=new Map();let targets=[],frameHandle=null,lastFrame=0;
function renderReplay(){
  if(!state.mixed?.replay)return;
  const replay=state.mixed.replay,lastWeek=replay.frames.length-1;state.week=Math.min(state.week,lastWeek);
  const frame=replay.frames[state.week],population=replay.agents.length;$('#participantId').max=population;$('#replayEyebrow').textContent=`ONE SEASON, ${fmt(population)} STORIES`;$('#replaySeed').textContent=`單季 SEED ${replay.seed}`;
  $('#weekSlider').max=lastWeek;$('#weekSlider').value=state.week;$('#weekSlider').style.setProperty('--fill',`${state.week/lastWeek*100}%`);$('#weekLabel').textContent=`第 ${state.week} / ${lastWeek} 週`;
  $('#weekSummary').innerHTML=[['全市場本週投遞',fmt(frame.applications)],[state.mixed.config.timingMode?'全市場 OA 邀請':'全市場 ATS',fmt(frame.ats)],['全市場 Onsite',fmt(frame.onsite)],['全市場新增 Offer',fmt(frame.hires)],['全市場累計上岸',`${fmt(frame.cumulative)} / ${fmt(population)}`]].map(([l,v])=>`<div class="week-stat"><span>${l}</span><b>${v}</b></div>`).join('');
  const active=state.mixed.stats.filter(s=>s.n).map(s=>s.id),filter=$('#replayFilter'),signature=active.join(',');
  if(filter.dataset.signature!==signature){filter.innerHTML='<option value="all">全部參賽者</option>'+active.map(k=>`<option value="${k}">${STRATEGIES[k].name}</option>`).join('');filter.dataset.signature=signature;}
  $('#arenaLegend').innerHTML='<span class="legend-item"><i style="background:#e0ba87"></i>黃點：需要贊助</span><span class="legend-item"><i style="background:#62c5cf"></i>藍點：不需贊助</span>'+legend(active);
  const visible=frame.agents.filter(a=>(filter.value==='all'||a[1]===Number(filter.value))&&(state.cohort==='all'||needsSponsor(replay.agents[a[0]],state.mixed)===(state.cohort==='required')));$('#replayVisibleCount').textContent=`顯示 ${fmt(visible.length)} / ${fmt(population)} 人`;
  const groups=Array.from({length:5},()=>[]);visible.forEach(a=>groups[a[2]].push(a));
  targets=[];
  groups.forEach((list,lane)=>{
    const laneW=210,innerW=188,innerH=390,cell=Math.min(24,Math.max(7,Math.sqrt(innerW*innerH/Math.max(1,list.length)*.72))),cols=Math.max(1,Math.floor(innerW/cell));
    list.forEach((a,i)=>{const x=20+lane*218+14+(i%cols)*cell+cell/2,y=92+Math.floor(i/cols)*cell*1.25;targets.push({id:a[0],k:a[1],phase:lane,needsSponsor:needsSponsor(replay.agents[a[0]],state.mixed),blocked:a[3],x,y,size:Math.min(14,cell*.72)});if(!positions.has(a[0]))positions.set(a[0],{x,y});});
  });
  $('#arena').height=Math.max(500,...targets.map(t=>Math.ceil(t.y+t.size+24)));$('#arena').setAttribute('aria-label',`${fmt(visible.length)} 名參賽者的招募階段分布`);
  if(frameHandle)cancelAnimationFrame(frameHandle);lastFrame=performance.now();animateArena(lastFrame);
  if(state.selectedAgent!==null)showParticipant(state.selectedAgent);
}
function animateArena(now){
  const ctx=$('#arena').getContext('2d'),dt=Math.min(50,now-lastFrame);lastFrame=now;
  ctx.clearRect(0,0,1100,$('#arena').height);const names=state.mixed.config.timingMode?['持續求職','等回覆／OA','等 Onsite','面試／等決策','取得 Offer']:['持續求職','ATS 通過','OA 通過','Onsite','取得 Offer'];let moving=false;
  for(let lane=0;lane<5;lane++){
    const x=10+lane*218;ctx.fillStyle=lane===4?'#1b2b24':'#1b252a';ctx.beginPath();ctx.roundRect(x,12,208,$('#arena').height-24,9);ctx.fill();
    ctx.font='500 15px "Noto Sans TC", sans-serif';ctx.fillStyle=lane===4?'#c2ee81':'#bac8ca';ctx.fillText(translateText(names[lane]),x+15,38,180);ctx.font='12px "DM Sans",sans-serif';ctx.fillStyle='#71868c';ctx.fillText(translateText(`${targets.filter(t=>t.phase===lane).length} 人`),x+15,60);ctx.strokeStyle='#344147';ctx.beginPath();ctx.moveTo(x+12,72);ctx.lineTo(x+195,72);ctx.stroke();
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
    ctx.fillStyle=t.needsSponsor?'#e0ba87':'#62c5cf';ctx.beginPath();ctx.arc(x+s*.45,y-s*.4,Math.max(1.2,s*.14),0,Math.PI*2);ctx.fill();
    if(t.id===state.selectedAgent){ctx.strokeStyle='#eff9df';ctx.lineWidth=1.5;ctx.strokeRect(x-s*.65,y-s*.65,s*1.3,s*1.6);}
  }
  if(moving&&state.view==='replay')frameHandle=requestAnimationFrame(animateArena);else frameHandle=null;
}
function showParticipant(id){
  const replay=state.mixed?.replay;if(!replay)return;const a=replay.agents[id];if(!a)return;state.selectedAgent=id;$('#participantId').value=id+1;
  const f=replay.frames[state.week].agents[id],names=state.mixed.config.timingMode?['持續求職','等待回覆或 OA','OA 通過，等待 Onsite','Onsite／等待錄取決策','已取得 Offer']:['持續求職','履歷通過，等待 OA','OA 通過，等待 Onsite','本週進入 Onsite','已取得 Offer'];
  $('#participantInfo').innerHTML=`<strong style="color:${STRATEGIES[a.k].color}">#${String(id+1).padStart(3,'0')} ${STRATEGIES[a.k].name}</strong> · <span class="visa-badge">${needsSponsor(a,state.mixed)?'需要贊助':'不需贊助'}</span> · 技術 ${a.skill.toFixed(2)} · 背景 ${a.pedigree.toFixed(2)}<br>${names[f[2]]}${f[2]===4?` · 第 ${f[4]} 週上岸 · ${['BigTech','Tier-2','Startup / NonTech'][replay.firms[a.firm].tier]}`:''}${f[3]?` · 已被 ${f[3]} 家公司封鎖`:''}`;
}
function stopReplay(){clearTimeout(state.timer);state.playing=false;$('#playReplay').textContent='▶ 播放';}
function tickReplay(){if(!state.playing)return;if(state.week>=(state.mixed?.replay?.frames.length??17)-1){stopReplay();return;}state.week++;renderReplay();state.timer=setTimeout(tickReplay,Number($('#playSpeed').value));}
function toggleReplay(){if(state.playing){stopReplay();return;}if(!state.mixed)return;if(state.week>=(state.mixed?.replay?.frames.length??17)-1)state.week=0;state.playing=true;$('#playReplay').textContent='Ⅱ 暫停';renderReplay();state.timer=setTimeout(tickReplay,Number($('#playSpeed').value));}

function exportPayload(){if(state.view==='ecology')return {mode:'ecology',results:state.ecology};if(state.view==='sweep')return {mode:'sweep',...state.sweep};return {mode:'mixed',result:state.mixed};}
function download(ext){
  const payload=exportPayload();let content,mime;if(ext==='json'){content=JSON.stringify(payload,null,2);mime='application/json';}
  else {
    const plans=payload.mode==='mixed'?[{label:'混合錦標賽',result:state.mixed}]:payload.results;
    content=resultCSV(plans);mime='text/csv;charset=utf-8';
  }
  const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=url;a.download=`na-tech-${payload.mode}-${currentResult().config.population}people-seed-${currentResult().config.seed}.${ext}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#exportDialog').close();
}

initBrowserCompute();
setForm(LARGE_CONFIG);
initLanguage({onChange:()=>{
  $('#methodContent').innerHTML=getLanguage()==='en'?methodologyEnglish():methodology();
  if(state.view==='replay'&&state.mixed?.replay)renderReplay();
}});
$('#methodButton').onclick=$('#methodFooter').onclick=()=>$('#methodDialog').showModal();$('#closeMethod').onclick=()=>$('#methodDialog').close();
$('#exportButton').onclick=()=>$('#exportDialog').showModal();$('#closeExport').onclick=()=>$('#exportDialog').close();$('#downloadJSON').onclick=()=>download('json');$('#downloadCSV').onclick=()=>download('csv');
$$('dialog').forEach(d=>d.addEventListener('click',e=>{const r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();}));
$$('.tab').forEach(b=>b.onclick=()=>setView(b.dataset.view));
$('#configForm').addEventListener('input',e=>{updateOutputs();if(e.target.name?.startsWith('mixWeight')||['visaShare','referralShare','capacity'].includes(e.target.id))scheduleCompositionRefresh(600);else checkStale();});
for(const id of ['referralMode','strategyCount','population','scaleOpenings','weeks','timingMode','responseWeeks','interviewWeeks','offerDelayWeeks'])$(`#${id}`).addEventListener('change',()=>scheduleCompositionRefresh());
for(const id of ['computeBackend','computeWorkers','browserWorkers'])$(`#${id}`).addEventListener('change',()=>{mixedCache.clear();scheduleCompositionRefresh();});
$('#configForm').addEventListener('submit',e=>{e.preventDefault();startRun();});$('#cancelButton').onclick=stopRun;
$('#reset').onclick=()=>{setForm(LARGE_CONFIG);scheduleCompositionRefresh();toast('已重設為 12,000 人、12 種策略。');};
$('#equalMix').onclick=()=>{renderMixture(Array(12).fill(1));updateOutputs();scheduleCompositionRefresh();};
$$('[data-visa-share]').forEach(b=>b.onclick=()=>{$('#visaShare').value=b.dataset.visaShare;updateOutputs();scheduleCompositionRefresh();});
$('#cohortView').onchange=e=>{state.cohort=e.target.value;stopReplay();setView(state.view);};
$('#replayFilter').onchange=()=>{renderReplay();$('.arena-wrap').scrollTop=0;};
$('#sweepKey').onchange=()=>{const key=$('#sweepKey').value;if(state.sweeps[key]){state.sweep=state.sweeps[key];setView('sweep');}else checkStale();};
$('#playReplay').onclick=toggleReplay;$('#weekSlider').oninput=e=>{stopReplay();state.week=Number(e.target.value);renderReplay();};
$('#playSpeed').onchange=()=>{if(state.playing){clearTimeout(state.timer);state.timer=setTimeout(tickReplay,Number($('#playSpeed').value));}};
$('#arena').onclick=e=>{const rect=e.currentTarget.getBoundingClientRect(),x=(e.clientX-rect.left)*1100/rect.width,y=(e.clientY-rect.top)*e.currentTarget.height/rect.height;let nearest=null,d=20;for(const t of targets){const p=positions.get(t.id),distance=Math.hypot(x-p.x,y-p.y);if(distance<d){d=distance;nearest=t;}}if(nearest){showParticipant(nearest.id);lastFrame=performance.now()-20;animateArena(performance.now());}};
$('#findParticipant').onclick=()=>{const id=Number($('#participantId').value)-1,population=state.mixed?.replay?.agents.length||0;if(!Number.isInteger(id)||id<0||id>=population){toast(`請輸入 1–${fmt(population)} 的參賽者編號。`);return;}state.selectedAgent=id;const a=state.mixed.replay.agents[id];if(state.cohort!=='all'&&needsSponsor(a,state.mixed)!==(state.cohort==='required')){state.cohort='all';$('#cohortView').value='all';updateMeta();}$('#replayFilter').value=String(a.k);renderReplay();const target=targets.find(t=>t.id===id);if(target)$('.arena-wrap').scrollTop=Math.max(0,target.y*$('#arena').clientWidth/1100-120);};
window.addEventListener('beforeunload',()=>{clearScheduledRefresh();if(state.worker)state.worker.terminate();});
function normalizeResult(r){r.config=validateConfig({weeks:16,timingMode:r.version===VERSION?1:0,referralMode:0,...r.config});for(const stats of [r.stats,...Object.values(r.cohorts||{})])for(const s of stats)if(s.populationMedianWeek===undefined)s.populationMedianWeek=s.n&&s.winRate>=.5?s.weekly.findIndex(v=>v>=.5)+1:null;return r;}
$('#classicBaseline').onclick=async()=>{const revision=++selectionRevision;stopRun();try{const response=await fetch('./baseline.json');if(!response.ok)throw Error('無法載入基準');const classic=normalizeResult(await response.json());if(revision!==selectionRevision)return;state.classic=classic;setForm(state.classic.config);applyMixed(state.classic);setView('mixed');$('#runStatus').textContent='已載入原始 700 人、7 策略、1,000 季基準';}catch(e){toast(e.message);}};
async function init(){await initLocalCompute();$('#runtimeLabel').textContent=state.local?'v1.7.0 · 本機加速':'v1.7.0 · 瀏覽器版';$('#browserComputeHint').hidden=!!state.local;try{let response=state.local?await fetch('./api/last-result'):null;const resumed=response?.ok;if(!resumed)response=await fetch('./demo-baseline.json');if(!response.ok)throw Error('大型市場結果暫時無法讀取');const baseline=normalizeResult(await response.json());if(baseline.version!==VERSION)throw Error('參考資料版本不同，請執行實驗。');rememberMixed(baseline);if(!state.mixed&&!state.worker&&!state.compositionLinked){setForm(baseline.config);applyMixed(baseline);updateMeta();$('#runStatus').textContent=`已載入 ${fmt(baseline.config.population)} 人、${baseline.config.strategyCount} 策略、${baseline.seasons} 季結果`;}}catch(e){$('#resultMeta').textContent=e.message;$('#runStatus').textContent='請按執行，產生大型市場結果。';}

}
init();
fetch('./referral-study.json').then(r=>r.ok?r.json():null).then(study=>{state.referralStudy=study;if(state.mixed)renderReferralComparison(state.mixed);}).catch(()=>{});
fetch('./referral-evolution.json').then(r=>r.ok?r.json():null).then(study=>{state.evolutionStudy=study;if(state.mixed)renderReferralEvolution(state.mixed);}).catch(()=>{});
