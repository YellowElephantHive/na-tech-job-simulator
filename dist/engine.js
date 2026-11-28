export const VERSION = '1.4.0';
export const STRATEGIES = [
  {id:0, name:'AI 海投王', en:'Auto-Apply Spammer', short:'海投王', color:'#7c6cf2', energy:[30,40,0,30], apps:120, tagline:'量，就是我的超能力。', desc:'自動投遞與批次改寫履歷。申請量大，也把公開池推向擁塞。', accessory:'antenna', tiers:[.58,.32,.10]},
  {id:1, name:'刷題苦行僧', en:'LeetCode Grinder', short:'刷題僧', color:'#e3a735', energy:[15,75,5,5], apps:25, tagline:'只差一張面試入場券。', desc:'把精力押在演算法與系統設計；面試能力成長快，履歷前端較弱。', accessory:'headband', tiers:[.45,.40,.15]},
  {id:2, name:'內推社交王', en:'Coffee-Chat Networker', short:'社交王', color:'#e36b8b', energy:[10,25,55,10], apps:15, tagline:'先喝杯咖啡，再聊機會。', desc:'用有限內推代幣進入快速通道，但技術準備的時間相對少。', accessory:'coffee', tiers:[.35,.45,.20]},
  {id:3, name:'精準狙擊手', en:'Targeted Craftsperson', short:'狙擊手', color:'#57a9dc', energy:[10,35,15,40], apps:8, tagline:'八份申請，八次認真出手。', desc:'客製履歷、研究職缺並直接聯繫主管；投遞少，單季結果較容易波動。', accessory:'glasses', tiers:[.25,.50,.25]},
  {id:4, name:'開源建構者', en:'Build-in-Public Hacker', short:'建構者', color:'#3cb497', energy:[10,25,15,50], apps:12, tagline:'我的作品，會替我說話。', desc:'作品集隨週數累積，前六週較慢。重視探索的 ATS 才看得見這份投入。', accessory:'cap', tiers:[.20,.40,.40]},
  {id:5, name:'AI 面試作弊仔', en:'Stealth AI Cheater', short:'作弊仔', color:'#dd8452', energy:[35,10,10,45], apps:80, tagline:'捷徑很快，代價也很快。', desc:'工具提高測驗表現，但每次偵測都會永久封鎖本季該公司，並取消進度。', accessory:'visor', tiers:[.45,.40,.15]},
  {id:6, name:'低擁塞保守派', en:'Low-Congestion Strategist', short:'保守派', color:'#8ca45d', energy:[20,40,20,20], apps:20, tagline:'換條路，也能抵達。', desc:'集中地方與非科技公司，減少公開池競爭。需要簽證時，可選市場會縮小。', accessory:'beanie', tiers:[.02,.18,.80]},
  {id:7, name:'均衡經營者', en:'Balanced Generalist', short:'均衡派', color:'#b7a3dc', energy:[20,35,25,20], apps:25, tagline:'每一道關卡，都留一手。', desc:'平均兼顧投遞、面試與人脈，沒有單一極端優勢。', accessory:'glasses', tiers:[.25,.45,.30]},
  {id:8, name:'作品刷題派', en:'Builder–Grinder', short:'作品刷題', color:'#62c5cf', energy:[10,50,10,30], apps:12, tagline:'作品說服你，面試證明我。', desc:'保留作品累積，同時提高刷題投入；Networking 與投遞量有限。', accessory:'cap', tiers:[.25,.45,.30]},
  {id:9, name:'內推刷題派', en:'Networker–Grinder', short:'內推刷題', color:'#e0ba87', energy:[10,50,35,5], apps:15, tagline:'拿到面試，也準備接住。', desc:'分配精力給內推與技術準備，作品與履歷客製投入較少。', accessory:'headband', tiers:[.40,.40,.20]},
  {id:10, name:'AI 協作精投派', en:'AI-Assisted Applicant', short:'AI 精投', color:'#b9c95f', energy:[25,35,20,20], apps:40, tagline:'讓 AI 幫投遞，面試自己來。', desc:'用 AI 加快整理與履歷包裝，保留面試準備；不使用面試作弊加成。', accessory:'antenna', tiers:[.30,.45,.25]},
  {id:11, name:'人脈建構者', en:'Connected Builder', short:'人脈建構', color:'#d68ab9', energy:[10,25,35,30], apps:15, tagline:'讓作品有機會被看見。', desc:'持續做作品，也投入人脈讓成果進入招募漏斗；刷題成長較慢。', accessory:'coffee', tiers:[.20,.45,.35]},
];
export const DEFAULT_CONFIG = Object.freeze({seasons:1000, seed:2026, weeks:16, timingMode:1, responseWeeks:2, interviewWeeks:3, offerDelayWeeks:1, population:700, scaleOpenings:true, strategyCount:7, mixture:Object.freeze(Array(12).fill(1)), aiPenetration:.8, aiReduction:.2, exploration:.3, detectOA:.15, detectOnsite:.5, visaShare:.2, capacity:12, referralMode:1, referralShare:.25, ghostRate:.06, inflation:.012, sponsorBig:.9, sponsorTier2:.65, sponsorSmall:.18});
export const LARGE_CONFIG = Object.freeze({...DEFAULT_CONFIG,seasons:100,population:12000,strategyCount:12});
export function marketSize(config){const factor=config.scaleOpenings===false?1:config.population/700;const tiers=[25,50,75].map(n=>Math.max(1,Math.round(n*factor)));return {tiers,offsets:[0,tiers[0],tiers[0]+tiers[1]],firms:tiers.reduce((a,b)=>a+b,0),baseHC:tiers[0]*3+tiers[1]*2+tiers[2]};}
export function configuredMix(c){return c.mixture.map((w,k)=>k<c.strategyCount?w:0);}
export const EXPERIMENTS = [
  {id:'mixed', label:'七策略混合', mix:[1,1,1,1,1,1,1]},
  {id:'spam', label:'全員海投王', mix:[1,0,0,0,0,0,0]},
  {id:'target', label:'全員狙擊手', mix:[0,0,0,1,0,0,0]},
  {id:'build', label:'全員建構者', mix:[0,0,0,0,1,0,0]},
  {id:'networkInvasion', label:'90% 海投 + 10% 內推', mix:[.9,0,.1,0,0,0,0]},
  {id:'buildInvasion', label:'90% 海投 + 10% 開源', mix:[.9,0,0,0,.1,0,0]},
];
export const SWEEPS = {
  aiReduction:{name:'AI 初階 HC 縮減', values:[0,.1,.2,.3,.4,.5]},
  exploration:{name:'探索型 ATS 比例', values:[0,.12,.24,.36,.48,.6]},
  detectOnsite:{name:'Onsite AI 偵測率', values:[.1,.24,.38,.52,.66,.8]},
  visa:{name:'簽證需求', values:[false,true]},
  visaShare:{name:'需要贊助者比例', values:[.1,.2,.3,.4,.5]},
  referralShare:{name:'內推占審閱容量上限', values:[.1,.25,.5]},
};
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export function random(seed){let x=seed>>>0;return()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
function normal(r){return Math.sqrt(-2*Math.log(Math.max(1e-12,r())))*Math.cos(2*Math.PI*r());}
export function validateConfig(input={}){
  const c={...DEFAULT_CONFIG,...input};
  // Historical configs have a market-wide boolean. Explicit new shares take precedence.
  if(!Object.hasOwn(input,'visaShare')&&Object.hasOwn(input,'visa'))c.visaShare=input.visa?1:0;
  delete c.visa;
  for(const k of ['visaShare','aiPenetration','aiReduction','exploration','detectOA','detectOnsite','ghostRate','sponsorBig','sponsorTier2','sponsorSmall','referralShare']) if(!Number.isFinite(c[k])||c[k]<0||c[k]>1)throw Error(`${k} 必須介於 0 與 1`);
  for(const [k,a,b] of [['seasons',1,10000],['population',700,12000],['capacity',1,100],['seed',0,4294967295]])if(!Number.isInteger(c[k])||c[k]<a||c[k]>b)throw Error(`${k} 超出範圍`);
  for(const [k,a,b] of [['weeks',16,26],['timingMode',0,1],['referralMode',0,1],['responseWeeks',1,6],['interviewWeeks',2,6],['offerDelayWeeks',1,4]])if(!Number.isInteger(c[k])||c[k]<a||c[k]>b)throw Error(`${k} 超出範圍`);
  if(![7,12].includes(c.strategyCount))throw Error('策略種類必須為 7 或 12');
  if(!Array.isArray(c.mixture)||c.mixture.length!==STRATEGIES.length||c.mixture.some(w=>!Number.isFinite(w)||w<0)||!configuredMix(c).some(w=>w>0))throw Error('策略權重必須非負，且至少一種大於零');
  c.mixture=[...c.mixture];c.scaleOpenings=!!c.scaleOpenings;
  if(!Number.isFinite(c.inflation)||c.inflation<0||c.inflation>.1)throw Error('inflation 超出範圍');
  return c;
}
export function countsFromMix(n,input){
  if(!Array.isArray(input)||input.length>STRATEGIES.length||input.some(x=>!Number.isFinite(x)||x<0)||!input.some(x=>x>0))throw Error('策略比例無效');
  const mix=Array.from({length:STRATEGIES.length},(_,k)=>input[k]??0);
  const sum=mix.reduce((a,b)=>a+b,0), raw=mix.map(x=>n*x/sum), counts=raw.map(Math.floor);
  const order=raw.map((x,i)=>[x-counts[i],i]).sort((a,b)=>b[0]-a[0]);
  for(let i=0,left=n-counts.reduce((a,b)=>a+b,0);i<left;i++)counts[order[i][1]]++;
  return counts;
}
const emptyStats=(weeks=16)=>({n:0,wins:0,applications:0,visaRejected:0,seen:0,ats:0,oa:0,onsite:0,qualified:0,detected:0,burnout:0,reward:0,tierBonus:0,offerWeeks:[],weekly:Array(weeks).fill(0),replyWait:0,applicationTime:0,pendingAtEnd:0,referrals:0,referralProcessed:0,referralSeen:0});
export const COHORTS=['required','unrestricted'];
const fields=['n','wins','applications','visaRejected','seen','ats','oa','onsite','qualified','detected','burnout','reward','tierBonus','replyWait','applicationTime','pendingAtEnd','referrals','referralProcessed','referralSeen'];
export const referralLimit=(capacity,share)=>Math.min(capacity,Math.round(capacity*share));
// Shared processing slots. Samples are uniform, without replacement; an unused
// referral slot returns to the public pool, never expanding the total budget.
export function reviewPlan(publicIds,referralIds,capacity,share,r){
  const cap=referralLimit(capacity,share),refCount=Math.min(cap,referralIds.length);
  const take=(ids,n)=>{for(let x=0;x<n;x++){const y=x+Math.floor(r()*(ids.length-x));[ids[x],ids[y]]=[ids[y],ids[x]];}return ids.slice(0,n);};
  const refs=take(referralIds,refCount),pubs=take(publicIds,Math.min(capacity-refCount,publicIds.length));
  return {refs,pubs,cap};
}
export function sponsorshipCounts(counts,share){
  const raw=counts.map(n=>n*share),out=raw.map(Math.floor),target=Math.round(counts.reduce((a,b)=>a+b,0)*share);
  const order=counts.map((_,i)=>i).sort((a,b)=>(raw[b]-out[b])-(raw[a]-out[a])||a-b);
  for(let i=0,left=target-out.reduce((a,b)=>a+b,0);i<left;i++)out[order[i]]++;
  return out;
}
function combineStats(a,b){
  const out=emptyStats(a.weekly.length);for(const field of fields)out[field]=a[field]+b[field];
  out.offerWeeks=[...a.offerWeeks,...b.offerWeeks];out.weekly=a.weekly.map((n,w)=>n+b.weekly[w]);return out;
}

// Employer-proposing deferred acceptance, with tier preference and stable firm-id ties.
export function matchOffers(lists, firms, agents){
  const held=new Int32Array(agents.length).fill(-1), used=new Int32Array(firms.length), cursor=new Int32Array(firms.length);
  const queues=lists.map(xs=>xs.slice().sort((a,b)=>b.score-a.score||a.id-b.id));
  const queue=firms.map((_,i)=>i); let proposals=0;
  for(let q=0;q<queue.length;q++){
    const j=queue[q], f=firms[j];
    while(used[j]<f.remaining&&cursor[j]<queues[j].length){
      const id=queues[j][cursor[j]++].id; if(agents[id].gotOffer)continue;
      proposals++;const old=held[id];
      if(old===j)continue;
      if(old<0||f.tier<firms[old].tier||(f.tier===firms[old].tier&&j<old)){
        if(old>=0){used[old]--;queue.push(old);}
        held[id]=j;used[j]++;
      }
    }
  }
  return {held,used,proposals};
}

export function simulateSeason(input={},mix=null,seasonIndex=0,trace=false,randomFactory=random){
  const c=validateConfig(input), seed=(c.seed+Math.imul(seasonIndex+1,0x9E3779B1))>>>0, r=randomFactory(seed), er=randomFactory(seed^0xa5a5a5a5);
  mix=mix??configuredMix(c);
  const market=marketSize(c),firmCount=market.firms,counts=countsFromMix(c.population,mix);
  const cohorts=Object.fromEntries(COHORTS.map(key=>[key,STRATEGIES.map(()=>emptyStats(c.weeks))]));
  const agentStats=a=>cohorts[a.needsSponsor?'required':'unrestricted'][a.k];
  const firms=Array.from({length:firmCount},(_,id)=>{
    const tier=id<market.offsets[1]?0:id<market.offsets[2]?1:2, base=[3,2,1][tier], junior=er()<.65;
    let capacity=0;for(let n=0;n<base;n++)if(!junior||er()>=c.aiReduction)capacity++;
    const sponsor=er()<[c.sponsorBig,c.sponsorTier2,c.sponsorSmall][tier], exploration=er()<c.exploration, ghost=er()<c.ghostRate;
    return {id,tier,junior,capacity,remaining:capacity,sponsor,exploration,ghost,bar:[.35,.31,.27][tier],review:Math.max(1,Math.round(c.capacity*[1.5,1,.75][tier]))};
  });
  const agents=[];
  for(let k=0;k<STRATEGIES.length;k++)for(let x=0;x<counts[k];x++){
    const id=agents.length;agents.push({id,k,skill:clamp(.5+.15*normal(r)),pedigree:clamp(.5+.2*normal(r)),gotOffer:false,offerWeek:0,firm:-1,burnout:0,blacklists:0,phase:0,needsSponsor:false});
  }
  // Independent stream keeps ability, company draws and endpoint simulations intact.
  // Shuffle within each strategy: identity is independent of ability and ID order.
  const vr=random(seed^0x73b4a291),sponsored=sponsorshipCounts(counts,c.visaShare);let offset=0;
  counts.forEach((n,k)=>{const ids=Array.from({length:n},(_,i)=>offset+i);for(let i=n-1;i>0;i--){const j=Math.floor(vr()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]];}for(let i=0;i<sponsored[k];i++)agents[ids[i]].needsSponsor=true;offset+=n;});
  for(const a of agents)agentStats(a).n++;
  const blocked=new Uint8Array(c.population*firmCount), pending=new Uint8Array(c.population*firmCount), stamps=new Uint8Array(c.population*firmCount);
  let oaQueue=[],onsiteQueue=[],responseQueue=[],decisionQueue=[];const frames=[],weekly=[],reviewAudit=[];
  // Separate stream: delays do not consume score/ability randomness or depend on the horizon.
  const timing=randomFactory(seed^0x4c19b73d),delayed=!!c.timingMode;
  const responseDelay=()=>{const u=timing();return Math.max(1,c.responseWeeks+(u<.2?-1:u<.65?0:u<.9?1:2));};
  const interviewDelay=()=>{const u=timing();return Math.max(2,c.interviewWeeks+(u<.25?-1:u<.75?0:1));};
  const offerDelay=()=>c.offerDelayWeeks+(timing()<.6?0:1);
  const totalHC=firms.reduce((n,f)=>n+f.capacity,0), activeHC=firms.reduce((n,f)=>n+(f.ghost?0:f.capacity),0);
  const properties=(a,w)=>{
    const s=STRATEGIES[a.k], prep=clamp(.12+s.energy[1]*.006+w*.012*s.energy[1]/40);
    const pow=[4,8,11].includes(a.k)?clamp(.08+Math.max(0,w-3)*.085*s.energy[3]/50)*(w<=6?.5:1):clamp(s.energy[3]/100*(.6+w*.04))*([0,5,10].includes(a.k)?.15:1);
    return {prep,pow,comm:clamp(.2+s.energy[2]*.007+pow*.5),polish:[.98,.3,.45,.95,.5,.95,.55,.65,.5,.45,.9,.5][a.k]};
  };
  const snapshot=(w,events)=>({week:w,agents:agents.map(a=>[a.id,a.k,a.gotOffer?4:a.phase,a.blacklists,a.offerWeek]),...events});
  if(trace)frames.push(snapshot(0,{applications:0,seen:0,ats:0,oa:0,onsite:0,hires:0,cumulative:0,congestion:0,detect:0}));
  for(let w=1;w<=c.weeks;w++){
    agents.forEach(a=>{a.phase=0;});
    const event={applications:0,seen:0,ats:0,oa:0,onsite:0,hires:0,cumulative:0,congestion:0,detect:0};
    const nextOA=[],nextOnsite=[],nextResponses=[],nextDecisions=[],qualified=firms.map(()=>[]),offerApplications=new Map();
    const detect=(a,j)=>{blocked[a.id*firmCount+j]=1;pending[a.id*firmCount+j]=0;a.blacklists++;agentStats(a).detected++;event.detect++;};
    for(const entry of decisionQueue){
      const a=agents[entry.id],f=firms[entry.j],pos=a.id*firmCount+f.id;
      if(a.gotOffer||blocked[pos]||f.remaining<=0){pending[pos]=0;continue;}
      if(entry.due>w){nextDecisions.push(entry);continue;}
      pending[pos]=0;qualified[f.id].push({id:a.id,score:entry.score});offerApplications.set(pos,entry.applied);
    }
    // Keep future events queued; invitations and decisions only become visible when due.
    for(const entry of onsiteQueue){
      const a=agents[entry.id],f=firms[entry.j],pos=a.id*firmCount+f.id;
      if(a.gotOffer||blocked[pos]||f.remaining<=0){pending[pos]=0;continue;}
      if(delayed&&entry.due>w){nextOnsite.push(entry);continue;}
      pending[pos]=0;
      a.phase=3;agentStats(a).onsite++;event.onsite++;
      if(a.k===5&&r()<c.detectOnsite){detect(a,f.id);continue;}
      const p=properties(a,w),score=.55*a.skill+.25*p.prep+.2*p.comm+(a.k===5?.3*.28:0)+.11*normal(r);
      if(score>=[.60,.54,.47][f.tier]){agentStats(a).qualified++;if(!f.ghost){
        if(delayed){pending[pos]=1;nextDecisions.push({...entry,score,due:w+offerDelay()});}
        else {qualified[f.id].push({id:a.id,score});offerApplications.set(pos,entry.applied);}
      }}
    }
    for(const entry of oaQueue){
      const a=agents[entry.id],f=firms[entry.j],pos=a.id*firmCount+f.id;
      if(a.gotOffer||blocked[pos]||f.remaining<=0){pending[pos]=0;continue;}
      if(delayed&&entry.due>w){nextOA.push(entry);continue;}
      if(a.k===5&&r()<c.detectOA){detect(a,f.id);continue;}
      const p=properties(a,w),score=.5*a.skill+.5*p.prep+(a.k===5?.28:0)+.12*normal(r);
      if(score>=[.56,.50,.44][f.tier]){nextOnsite.push(delayed?{...entry,due:w+entry.loop-1}:entry);a.phase=Math.max(a.phase,2);agentStats(a).oa++;event.oa++;}else pending[pos]=0;
    }
    for(const entry of responseQueue){
      const a=agents[entry.id],f=firms[entry.j],pos=a.id*firmCount+f.id;
      if(a.gotOffer||blocked[pos]||f.remaining<=0){pending[pos]=0;continue;}
      if(entry.due>w){nextResponses.push(entry);continue;}
      agentStats(a).ats++;agentStats(a).replyWait+=w-entry.applied;event.ats++;
      if(!a.firstReplyWeek)a.firstReplyWeek=w;
      nextOA.push({...entry,due:w+1,loop:interviewDelay()});a.phase=Math.max(a.phase,1);
    }
    const matching=matchOffers(qualified,firms,agents);
    for(const a of agents)if(matching.held[a.id]>=0){
      const j=matching.held[a.id],f=firms[j];a.gotOffer=true;a.offerWeek=w;a.firm=j;f.remaining--;
      agentStats(a).wins++;agentStats(a).offerWeeks.push(w);agentStats(a).tierBonus+=[30,15,0][f.tier];event.hires++;
      const applied=offerApplications.get(a.id*firmCount+j);agentStats(a).applicationTime+=w-applied;
      if(delayed)a.offerApplicationWeek=applied;
    }
    const pubs=firms.map(()=>[]),refs=firms.map(()=>[]),interviewLoad=new Uint16Array(agents.length);
    for(const e of oaQueue)if(!delayed||e.due===w)interviewLoad[e.id]++;for(const e of onsiteQueue)if(!delayed||e.due===w)interviewLoad[e.id]++;
    for(const a of agents){
      if(a.gotOffer)continue;
      const s=STRATEGIES[a.k];let tokens=Math.floor(s.energy[2]/10)+(r()<(s.energy[2]%10)/10?1:0)+(a.k===3?1:0),sent=0;
      for(let attempt=0;attempt<s.apps*3&&sent<s.apps;attempt++){
        const u=r(),tier=u<s.tiers[0]?0:u<s.tiers[0]+s.tiers[1]?1:2;
        const j=market.offsets[tier]+Math.floor(r()*market.tiers[tier]);
        const f=firms[j],pos=a.id*firmCount+j;
        if(f.remaining<=0||blocked[pos]||pending[pos]||stamps[pos]===w)continue;
        stamps[pos]=w;sent++;agentStats(a).applications++;event.applications++;
        if(a.needsSponsor&&!f.sponsor){agentStats(a).visaRejected++;continue;}
        if(tokens>0){refs[j].push(a.id);tokens--;agentStats(a).referrals++;}else pubs[j].push(a.id);
      }
      const interviews=interviewLoad[a.id];
      a.burnout+=Math.max(0,100+interviews*8+sent*.08-110);
    }
    for(const f of firms){
      const list=pubs[f.id],ref=refs[f.id],n=list.length;
      event.congestion+=n/f.review;
      const screen=(id,referral)=>{
        const a=agents[id],p=properties(a,w),s=agentStats(a);s.seen++;if(referral)s.referralSeen++;event.seen++;
        const score=.45*a.pedigree+.32*(1-c.aiPenetration)*p.polish+.24*(referral?.85:0)+.35*(f.exploration?p.pow:0)+.1*normal(r);
        if(score>=f.bar){pending[id*firmCount+f.id]=1;
          if(delayed)nextResponses.push({id,j:f.id,applied:w,due:w+responseDelay()});
          else {s.ats++;event.ats++;nextOA.push({id,j:f.id,applied:w});a.phase=Math.max(a.phase,1);}
        }
      };
      if(c.referralMode){
        const plan=reviewPlan(list,ref,f.review,c.referralShare,r);
        for(const id of plan.refs){agentStats(agents[id]).referralProcessed++;if(r()<.85)screen(id,true);}
        for(const id of plan.pubs)screen(id,false);
        if(trace)reviewAudit.push([w,f.id,f.review,plan.cap,ref.length,plan.refs.length,plan.pubs.length]);
      }else{
        // Preserve the original RNG order and unlimited referral path for comparisons.
        for(let x=0,limit=Math.min(f.review,n);x<limit;x++){const y=x+Math.floor(r()*(n-x));[list[x],list[y]]=[list[y],list[x]];screen(list[x],false);}
        for(const id of ref){agentStats(agents[id]).referralProcessed++;if(r()<.85)screen(id,true);}
      }
      if(n>2*f.review)f.bar=Math.min([.35,.31,.27][f.tier]+.16,f.bar+c.inflation);
    }
    event.congestion/=firmCount;
    for(const key of COHORTS)for(const s of cohorts[key]){s.weekly[w-1]=s.wins;event.cumulative+=s.wins;}
    if(delayed)for(const [queue,phase] of [[nextResponses,1],[nextOA,1],[nextOnsite,2],[nextDecisions,3]])for(const e of queue){const a=agents[e.id];if(!a.gotOffer&&firms[e.j].remaining>0)a.phase=Math.max(a.phase,phase);}
    weekly.push(event);if(trace)frames.push(snapshot(w,event));
    oaQueue=nextOA;onsiteQueue=nextOnsite;responseQueue=nextResponses;decisionQueue=nextDecisions;
  }
  const stillWaiting=new Set();for(const queue of [responseQueue,oaQueue,onsiteQueue,decisionQueue])for(const e of queue)if(!agents[e.id].gotOffer&&firms[e.j].remaining>0&&!blocked[e.id*firmCount+e.j])stillWaiting.add(e.id);
  for(const id of stillWaiting)agentStats(agents[id]).pendingAtEnd++;
  for(const a of agents){const s=agentStats(a);s.burnout+=a.burnout;s.reward+=100*(a.gotOffer?1:0)+(a.gotOffer?[30,15,0][firms[a.firm].tier]:0)-.2*a.burnout-15*(a.offerWeek||c.weeks)/16-80*a.blacklists;}
  const stats=STRATEGIES.map((_,k)=>combineStats(cohorts.required[k],cohorts.unrestricted[k]));
  const hires=stats.reduce((n,s)=>n+s.wins,0);
  return {seed,stats,totalHC,activeHC,hires,market,fill:totalHC?hires/totalHC:0,weekly,cohorts,...(trace?{frames,agents,firms,...(c.referralMode?{reviewAudit}:{})}: {})};
}

const emptyAccumulatorStats=(weeks)=>STRATEGIES.map(()=>({...emptyStats(weeks),weekCounts:Array(weeks+1).fill(0),rateSum:0,rateSq:0,rateSamples:0}));
export function createAccumulator(config,mix){config=validateConfig(config);return {version:VERSION,config:{...config},mix:[...mix],seasons:0,stats:emptyAccumulatorStats(config.weeks),cohorts:Object.fromEntries(COHORTS.map(key=>[key,emptyAccumulatorStats(config.weeks)])),fillSum:0,fillSq:0,totalHC:0,activeHC:0,hires:0,weekly:Array.from({length:config.weeks},()=>({applications:0,seen:0,ats:0,oa:0,onsite:0,hires:0,cumulative:0,congestion:0,detect:0})),replay:null};}
function accumulateStats(target,source){
  for(let k=0;k<STRATEGIES.length;k++){const s=source[k],a=target[k];for(const field of fields)a[field]+=s[field];for(const w of s.offerWeeks)a.weekCounts[w]++;a.weekly=a.weekly.map((v,i)=>v+s.weekly[i]);if(s.n){const rate=s.wins/s.n;a.rateSum+=rate;a.rateSq+=rate*rate;a.rateSamples++;}}
}
export function accumulate(acc,season){
  acc.seasons++;acc.fillSum+=season.fill;acc.fillSq+=season.fill**2;acc.totalHC+=season.totalHC;acc.activeHC+=season.activeHC;acc.hires+=season.hires;
  accumulateStats(acc.stats,season.stats);for(const key of COHORTS)accumulateStats(acc.cohorts[key],season.cohorts[key]);
  season.weekly.forEach((w,i)=>{for(const key of Object.keys(acc.weekly[i]))acc.weekly[i][key]+=w[key];});
  if(season.frames)acc.replay={seed:season.seed,frames:season.frames,agents:season.agents,firms:season.firms,totalHC:season.totalHC,activeHC:season.activeHC,...(season.reviewAudit?{reviewAudit:season.reviewAudit}:{})};
}
export function ci(mean,sq,n){if(n<2)return null;return 1.96*Math.sqrt(Math.max(0,(sq-n*mean*mean)/(n-1))/n);}
function finishStats(stats,missing=0){
  return stats.map((s,k)=>{const m=s.wins;let cumulative=0,low=0,high=0,sum=0;for(let w=1;w<s.weekCounts.length;w++){sum+=w*s.weekCounts[w];cumulative+=s.weekCounts[w];if(!low&&cumulative>Math.floor((m-1)/2))low=w;if(!high&&cumulative>Math.floor(m/2))high=w;}
    return {...s,id:k,winRate:s.n?s.wins/s.n:missing,ci:s.rateSamples?ci(s.rateSum/s.rateSamples,s.rateSq,s.rateSamples):null,visaRejectionRate:s.applications?s.visaRejected/s.applications:missing,atsRate:s.applications?s.ats/s.applications:missing,conversion:s.onsite?s.wins/s.onsite:missing,medianWeek:m?(low+high)/2:null,populationMedianWeek:s.n&&s.wins>=s.n/2?s.weekly.findIndex(n=>n>=s.n/2)+1:null,meanResponseWeeks:s.ats?s.replyWait/s.ats:null,meanApplicationWeeks:s.wins?s.applicationTime/s.wins:null,meanWeek:m?sum/m:null,utility:s.n?s.reward/s.n:missing,weekly:s.weekly.map(v=>s.n?v/s.n:missing),offerWeeks:undefined,weekCounts:undefined};});
}
export function finish(acc){
  const t=acc.seasons;return {...acc,fill:acc.fillSum/t,fillCI:ci(acc.fillSum/t,acc.fillSq,t),avgHC:acc.totalHC/t,avgHires:acc.hires/t,
    weekly:acc.weekly.map(w=>Object.fromEntries(Object.entries(w).map(([k,v])=>[k,v/t]))),
    stats:finishStats(acc.stats),cohorts:Object.fromEntries(COHORTS.map(key=>[key,finishStats(acc.cohorts[key],null)]))};
}
export function runBatch(config,mix=null){const c=validateConfig(config);mix=mix??configuredMix(c);const acc=createAccumulator(c,mix);for(let t=0;t<c.seasons;t++)accumulate(acc,simulateSeason(c,mix,t,t===0));return finish(acc);}
