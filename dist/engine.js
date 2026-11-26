export const VERSION = '1.0.0';
export const STRATEGIES = [
  {id:0, name:'AI 海投王', en:'Auto-Apply Spammer', short:'海投王', color:'#7c6cf2', energy:[30,40,0,30], apps:120, tagline:'量，就是我的超能力。', desc:'自動投遞與批次改寫履歷。申請量大，也把公開池推向擁塞。', accessory:'antenna', tiers:[.58,.32,.10]},
  {id:1, name:'刷題苦行僧', en:'LeetCode Grinder', short:'刷題僧', color:'#e3a735', energy:[15,75,5,5], apps:25, tagline:'只差一張面試入場券。', desc:'把精力押在演算法與系統設計；面試能力成長快，履歷前端較弱。', accessory:'headband', tiers:[.45,.40,.15]},
  {id:2, name:'內推社交王', en:'Coffee-Chat Networker', short:'社交王', color:'#e36b8b', energy:[10,25,55,10], apps:15, tagline:'先喝杯咖啡，再聊機會。', desc:'用有限內推代幣進入快速通道，但技術準備的時間相對少。', accessory:'coffee', tiers:[.35,.45,.20]},
  {id:3, name:'精準狙擊手', en:'Targeted Craftsperson', short:'狙擊手', color:'#57a9dc', energy:[10,35,15,40], apps:8, tagline:'八份申請，八次認真出手。', desc:'客製履歷、研究職缺並直接聯繫主管；投遞少，單季結果較容易波動。', accessory:'glasses', tiers:[.25,.50,.25]},
  {id:4, name:'開源建構者', en:'Build-in-Public Hacker', short:'建構者', color:'#3cb497', energy:[10,25,15,50], apps:12, tagline:'我的作品，會替我說話。', desc:'作品集隨週數累積，前六週較慢。重視探索的 ATS 才看得見這份投入。', accessory:'cap', tiers:[.20,.40,.40]},
  {id:5, name:'AI 面試作弊仔', en:'Stealth AI Cheater', short:'作弊仔', color:'#dd8452', energy:[35,10,10,45], apps:80, tagline:'捷徑很快，代價也很快。', desc:'工具提高測驗表現，但每次偵測都會永久封鎖本季該公司，並取消進度。', accessory:'visor', tiers:[.45,.40,.15]},
  {id:6, name:'低擁塞保守派', en:'Low-Congestion Strategist', short:'保守派', color:'#8ca45d', energy:[20,40,20,20], apps:20, tagline:'換條路，也能抵達。', desc:'集中地方與非科技公司，減少公開池競爭。需要簽證時，可選市場會縮小。', accessory:'beanie', tiers:[.02,.18,.80]},
];
export const DEFAULT_CONFIG = Object.freeze({seasons:1000, seed:2026, population:700, aiPenetration:.8, aiReduction:.2, exploration:.3, detectOA:.15, detectOnsite:.5, visa:false, capacity:12, ghostRate:.06, inflation:.012, sponsorBig:.9, sponsorTier2:.65, sponsorSmall:.18});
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
};
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export function random(seed){let x=seed>>>0;return()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
function normal(r){return Math.sqrt(-2*Math.log(Math.max(1e-12,r())))*Math.cos(2*Math.PI*r());}
export function validateConfig(input={}){
  const c={...DEFAULT_CONFIG,...input};
  for(const k of ['aiPenetration','aiReduction','exploration','detectOA','detectOnsite','ghostRate','sponsorBig','sponsorTier2','sponsorSmall']) if(!Number.isFinite(c[k])||c[k]<0||c[k]>1)throw Error(`${k} 必須介於 0 與 1`);
  for(const [k,a,b] of [['seasons',1,10000],['population',7,1400],['capacity',1,100],['seed',0,4294967295]])if(!Number.isInteger(c[k])||c[k]<a||c[k]>b)throw Error(`${k} 超出範圍`);
  if(!Number.isFinite(c.inflation)||c.inflation<0||c.inflation>.1)throw Error('inflation 超出範圍');
  c.visa=!!c.visa;return c;
}
function countsFromMix(n,mix){
  if(mix.length!==7||mix.some(x=>!Number.isFinite(x)||x<0)||!mix.some(x=>x>0))throw Error('策略比例無效');
  const sum=mix.reduce((a,b)=>a+b,0), raw=mix.map(x=>n*x/sum), counts=raw.map(Math.floor);
  const order=raw.map((x,i)=>[x-counts[i],i]).sort((a,b)=>b[0]-a[0]);
  for(let i=0,left=n-counts.reduce((a,b)=>a+b,0);i<left;i++)counts[order[i][1]]++;
  return counts;
}
const emptyStats=()=>({n:0,wins:0,applications:0,visaRejected:0,seen:0,ats:0,oa:0,onsite:0,qualified:0,detected:0,burnout:0,reward:0,tierBonus:0,offerWeeks:[],weekly:Array(16).fill(0)});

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

export function simulateSeason(input={},mix=EXPERIMENTS[0].mix,seasonIndex=0,trace=false){
  const c=validateConfig(input), seed=(c.seed+Math.imul(seasonIndex+1,0x9E3779B1))>>>0, r=random(seed), er=random(seed^0xa5a5a5a5);
  const counts=countsFromMix(c.population,mix), stats=STRATEGIES.map(emptyStats);
  const firms=Array.from({length:150},(_,id)=>{
    const tier=id<25?0:id<75?1:2, base=[3,2,1][tier], junior=er()<.65;
    let capacity=0;for(let n=0;n<base;n++)if(!junior||er()>=c.aiReduction)capacity++;
    const sponsor=er()<[c.sponsorBig,c.sponsorTier2,c.sponsorSmall][tier], exploration=er()<c.exploration, ghost=er()<c.ghostRate;
    return {id,tier,junior,capacity,remaining:capacity,sponsor,exploration,ghost,bar:[.35,.31,.27][tier],review:Math.max(1,Math.round(c.capacity*[1.5,1,.75][tier]))};
  });
  const agents=[];
  for(let k=0;k<7;k++)for(let x=0;x<counts[k];x++){
    const id=agents.length;agents.push({id,k,skill:clamp(.5+.15*normal(r)),pedigree:clamp(.5+.2*normal(r)),gotOffer:false,offerWeek:0,firm:-1,burnout:0,blacklists:0,phase:0});stats[k].n++;
  }
  const blocked=new Uint8Array(c.population*150), pending=new Uint8Array(c.population*150), stamps=new Uint8Array(c.population*150);
  let oaQueue=[],onsiteQueue=[];const frames=[],weekly=[];
  const totalHC=firms.reduce((n,f)=>n+f.capacity,0), activeHC=firms.reduce((n,f)=>n+(f.ghost?0:f.capacity),0);
  const properties=(a,w)=>{
    const s=STRATEGIES[a.k], prep=clamp(.12+s.energy[1]*.006+w*.012*s.energy[1]/40);
    const pow=a.k===4?clamp(.08+Math.max(0,w-3)*.085)*(w<=6?.5:1):clamp(s.energy[3]/100*(.6+w*.04))*(a.k===0||a.k===5?.15:1);
    return {prep,pow,comm:clamp(.2+s.energy[2]*.007+pow*.5),polish:[.98,.3,.45,.95,.5,.95,.55][a.k]};
  };
  const snapshot=(w,events)=>({week:w,agents:agents.map(a=>[a.id,a.k,a.gotOffer?4:a.phase,a.blacklists,a.offerWeek]),...events});
  if(trace)frames.push(snapshot(0,{applications:0,seen:0,ats:0,oa:0,onsite:0,hires:0,cumulative:0,congestion:0,detect:0}));
  for(let w=1;w<=16;w++){
    agents.forEach(a=>{a.phase=0;});
    const event={applications:0,seen:0,ats:0,oa:0,onsite:0,hires:0,cumulative:0,congestion:0,detect:0};
    const nextOA=[],nextOnsite=[],qualified=firms.map(()=>[]);
    const detect=(a,j)=>{blocked[a.id*150+j]=1;pending[a.id*150+j]=0;a.blacklists++;stats[a.k].detected++;event.detect++;};
    // Pipelines take one week per transition. Cancel stale/closed/blacklisted entries.
    for(const entry of onsiteQueue){
      const a=agents[entry.id],f=firms[entry.j],pos=a.id*150+f.id;pending[pos]=0;
      if(a.gotOffer||blocked[pos]||f.remaining<=0)continue;
      a.phase=3;stats[a.k].onsite++;event.onsite++;
      if(a.k===5&&r()<c.detectOnsite){detect(a,f.id);continue;}
      const p=properties(a,w),score=.55*a.skill+.25*p.prep+.2*p.comm+(a.k===5?.3*.28:0)+.11*normal(r);
      if(score>=[.60,.54,.47][f.tier]){stats[a.k].qualified++;if(!f.ghost)qualified[f.id].push({id:a.id,score});}
    }
    for(const entry of oaQueue){
      const a=agents[entry.id],f=firms[entry.j],pos=a.id*150+f.id;
      if(a.gotOffer||blocked[pos]||f.remaining<=0){pending[pos]=0;continue;}
      if(a.k===5&&r()<c.detectOA){detect(a,f.id);continue;}
      const p=properties(a,w),score=.5*a.skill+.5*p.prep+(a.k===5?.28:0)+.12*normal(r);
      if(score>=[.56,.50,.44][f.tier]){nextOnsite.push(entry);a.phase=Math.max(a.phase,2);stats[a.k].oa++;event.oa++;}else pending[pos]=0;
    }
    const matching=matchOffers(qualified,firms,agents);
    for(const a of agents)if(matching.held[a.id]>=0){
      const j=matching.held[a.id],f=firms[j];a.gotOffer=true;a.offerWeek=w;a.firm=j;f.remaining--;
      stats[a.k].wins++;stats[a.k].offerWeeks.push(w);stats[a.k].tierBonus+=[30,15,0][f.tier];event.hires++;
    }
    const pubs=firms.map(()=>[]),refs=firms.map(()=>[]),interviewLoad=new Uint16Array(agents.length);
    for(const e of oaQueue)interviewLoad[e.id]++;for(const e of onsiteQueue)interviewLoad[e.id]++;
    for(const a of agents){
      if(a.gotOffer)continue;
      const s=STRATEGIES[a.k];let tokens=Math.floor(s.energy[2]/10)+(r()<(s.energy[2]%10)/10?1:0)+(a.k===3?1:0),sent=0;
      for(let attempt=0;attempt<s.apps*3&&sent<s.apps;attempt++){
        const u=r(),tier=u<s.tiers[0]?0:u<s.tiers[0]+s.tiers[1]?1:2;
        const j=tier===0?Math.floor(r()*25):tier===1?25+Math.floor(r()*50):75+Math.floor(r()*75);
        const f=firms[j],pos=a.id*150+j;
        if(f.remaining<=0||blocked[pos]||pending[pos]||stamps[pos]===w)continue;
        stamps[pos]=w;sent++;stats[a.k].applications++;event.applications++;
        if(c.visa&&!f.sponsor){stats[a.k].visaRejected++;continue;}
        if(tokens>0){refs[j].push(a.id);tokens--;}else pubs[j].push(a.id);
      }
      const interviews=interviewLoad[a.id];
      a.burnout+=Math.max(0,100+interviews*8+sent*.08-110);
    }
    for(const f of firms){
      const list=pubs[f.id],ref=refs[f.id],n=list.length;
      event.congestion+=n/f.review;
      const screen=(id,referral)=>{
        const a=agents[id],p=properties(a,w),s=stats[a.k];s.seen++;event.seen++;
        const score=.45*a.pedigree+.32*(1-c.aiPenetration)*p.polish+.24*(referral?.85:0)+.35*(f.exploration?p.pow:0)+.1*normal(r);
        if(score>=f.bar){s.ats++;event.ats++;pending[id*150+f.id]=1;nextOA.push({id,j:f.id});a.phase=Math.max(a.phase,1);}
      };
      // Sample without replacement: each public application has probability min(1,C/N).
      for(let x=0,limit=Math.min(f.review,n);x<limit;x++){const y=x+Math.floor(r()*(n-x));[list[x],list[y]]=[list[y],list[x]];screen(list[x],false);}
      for(const id of ref)if(r()<.85)screen(id,true);
      if(n>2*f.review)f.bar=Math.min([.35,.31,.27][f.tier]+.16,f.bar+c.inflation);
    }
    event.congestion/=150;
    for(let k=0;k<7;k++){stats[k].weekly[w-1]=stats[k].wins;event.cumulative+=stats[k].wins;}
    weekly.push(event);if(trace)frames.push(snapshot(w,event));
    oaQueue=nextOA;onsiteQueue=nextOnsite;
  }
  for(const a of agents){const s=stats[a.k];s.burnout+=a.burnout;s.reward+=100*(a.gotOffer?1:0)+(a.gotOffer?[30,15,0][firms[a.firm].tier]:0)-.2*a.burnout-15*(a.offerWeek||16)/16-80*a.blacklists;}
  const hires=stats.reduce((n,s)=>n+s.wins,0);
  return {seed,stats,totalHC,activeHC,hires,fill:totalHC?hires/totalHC:0,weekly,...(trace?{frames,agents,firms}: {})};
}

export function createAccumulator(config,mix){return {version:VERSION,config:{...config},mix:[...mix],seasons:0,stats:STRATEGIES.map(()=>({...emptyStats(),rateSum:0,rateSq:0})),fillSum:0,fillSq:0,totalHC:0,activeHC:0,hires:0,weekly:Array.from({length:16},()=>({applications:0,seen:0,ats:0,oa:0,onsite:0,hires:0,cumulative:0,congestion:0,detect:0})),replay:null};}
export function accumulate(acc,season){
  acc.seasons++;acc.fillSum+=season.fill;acc.fillSq+=season.fill**2;acc.totalHC+=season.totalHC;acc.activeHC+=season.activeHC;acc.hires+=season.hires;
  for(let k=0;k<7;k++){const s=season.stats[k],a=acc.stats[k];for(const field of ['n','wins','applications','visaRejected','seen','ats','oa','onsite','qualified','detected','burnout','reward','tierBonus'])a[field]+=s[field];a.offerWeeks.push(...s.offerWeeks);a.weekly=a.weekly.map((v,i)=>v+s.weekly[i]);const rate=s.n?s.wins/s.n:0;a.rateSum+=rate;a.rateSq+=rate*rate;}
  season.weekly.forEach((w,i)=>{for(const key of Object.keys(acc.weekly[i]))acc.weekly[i][key]+=w[key];});
  if(season.frames)acc.replay={seed:season.seed,frames:season.frames,agents:season.agents,firms:season.firms,totalHC:season.totalHC,activeHC:season.activeHC};
}
export function ci(mean,sq,n){if(n<2)return null;return 1.96*Math.sqrt(Math.max(0,(sq-n*mean*mean)/(n-1))/n);}
export function finish(acc){
  const t=acc.seasons;return {...acc,fill:acc.fillSum/t,fillCI:ci(acc.fillSum/t,acc.fillSq,t),avgHC:acc.totalHC/t,avgHires:acc.hires/t,
    weekly:acc.weekly.map(w=>Object.fromEntries(Object.entries(w).map(([k,v])=>[k,v/t]))),
    stats:acc.stats.map((s,k)=>{const weeks=s.offerWeeks.slice().sort((a,b)=>a-b),m=weeks.length;return {...s,id:k,winRate:s.n?s.wins/s.n:0,ci:ci(s.rateSum/t,s.rateSq,t),atsRate:s.applications?s.ats/s.applications:0,conversion:s.onsite?s.wins/s.onsite:0,medianWeek:m?(weeks[(m-1)>>1]+weeks[m>>1])/2:null,meanWeek:m?weeks.reduce((a,b)=>a+b,0)/m:null,utility:s.n?s.reward/s.n:0,weekly:s.weekly.map(v=>s.n?v/s.n:0),offerWeeks:undefined};})};
}
export function runBatch(config,mix=EXPERIMENTS[0].mix){const c=validateConfig(config),acc=createAccumulator(c,mix);for(let t=0;t<c.seasons;t++)accumulate(acc,simulateSeason(c,mix,t,t===0));return finish(acc);}
