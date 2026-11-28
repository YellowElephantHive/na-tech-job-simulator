import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DEFAULT_CONFIG,COHORTS,validateConfig,countsFromMix,sponsorshipCounts,simulateSeason,runBatch} from '../dist/engine.js';
import {experimentPlans} from '../dist/experiments.js';

test('簽證比例驗證與舊版全員開關轉換',()=>{
  assert.equal(validateConfig({}).visaShare,.2);
  assert.equal(validateConfig({visa:true}).visaShare,1);
  assert.equal(validateConfig({visa:false}).visaShare,0);
  assert.equal(validateConfig({visa:true,visaShare:.3}).visaShare,.3);
  assert.equal('visa' in validateConfig({visa:true}),false);
  for(const visaShare of [-.01,1.01,NaN,null,'0.3'])assert.throws(()=>validateConfig({visaShare}));
});
test('每種策略按比例分組，整數尾數加總與總人口精確',()=>{
  for(const population of [700,1400,12000])for(const mixture of [Array(12).fill(1),[999,1,0,0,0,0,0,0,0,0,0,0]])for(const share of [0,.01,.2,.3,.37,1]){
    const counts=countsFromMix(population,mixture),required=sponsorshipCounts(counts,share);
    assert.equal(required.reduce((a,b)=>a+b,0),Math.round(population*share));
    required.forEach((n,k)=>{assert.ok(n>=0&&n<=counts[k]);assert.ok(Math.abs(n-counts[k]*share)<1.000001);});
  }
});
test('0%／100% 與 v1.1 的四組完整招募季完全相容',()=>{
  const fixture=JSON.parse(readFileSync(new URL('./fixtures/visa-endpoints-v1.1.json',import.meta.url)));
  for(const {config,digest} of fixture.cases){
    const {cohorts,...season}=simulateSeason({...config,timingMode:0,referralMode:0},null,0,true);
    season.stats=season.stats.map(({replyWait,applicationTime,pendingAtEnd,referrals,referralProcessed,referralSeen,...s})=>s);
    season.agents=season.agents.map(({needsSponsor,...a})=>a);
    assert.equal(createHash('sha256').update(JSON.stringify(season)).digest('hex'),digest);
  }
});
test('混合市場中無贊助職缺只擋需要贊助者，兩群共用有限 HC',()=>{
  const s=simulateSeason({...DEFAULT_CONFIG,visaShare:.3,sponsorBig:0,sponsorTier2:0,sponsorSmall:0},null,0,true);
  assert.equal(s.agents.filter(a=>a.needsSponsor).length,210);
  assert.ok(s.hires>0);assert.ok(s.cohorts.required.every(x=>x.applications===x.visaRejected&&x.seen===0&&x.wins===0));
  assert.ok(s.cohorts.unrestricted.every(x=>x.visaRejected===0));
  assert.ok(s.agents.filter(a=>a.needsSponsor).every(a=>!a.gotOffer));
  for(const f of s.firms)assert.equal(s.agents.filter(a=>a.firm===f.id).length,f.capacity-f.remaining);
});
test('所有公司都贊助時，身分標記不影響技能、路徑或錄用',()=>{
  const c={...DEFAULT_CONFIG,sponsorBig:1,sponsorTier2:1,sponsorSmall:1};
  const base=simulateSeason({...c,visaShare:0},null,0,true);
  for(const visaShare of [.3,1]){
    const s=simulateSeason({...c,visaShare},null,0,true);
    assert.deepEqual(s.frames,base.frames);assert.deepEqual(s.firms,base.firms);
    assert.deepEqual(s.agents.map(({needsSponsor,...a})=>a),base.agents.map(({needsSponsor,...a})=>a));
  }
});
test('分組漏斗、週次及錄用人數守恆，贊助者只錄用到支援公司',()=>{
  const s=simulateSeason({...DEFAULT_CONFIG,strategyCount:12,visaShare:.3},null,0,true);
  for(let k=0;k<12;k++){
    const a=s.cohorts.required[k],b=s.cohorts.unrestricted[k],all=s.stats[k];
    for(const field of ['n','wins','applications','visaRejected','seen','ats','oa','onsite','qualified','detected','tierBonus'])assert.equal(a[field]+b[field],all[field]);
    assert.deepEqual(all.weekly,a.weekly.map((n,w)=>n+b.weekly[w]));
    for(const x of [a,b])assert.ok(x.wins<=x.qualified&&x.qualified<=x.onsite&&x.onsite<=x.oa&&x.oa<=x.ats&&x.ats<=x.seen&&x.seen<=x.applications-x.visaRejected);
  }
  for(const a of s.agents)if(a.gotOffer&&a.needsSponsor)assert.ok(s.firms[a.firm].sponsor);
  assert.ok(s.hires<=s.activeHC);for(const f of s.firms)assert.equal(s.agents.filter(a=>a.firm===f.id).length,f.capacity-f.remaining);
});
test('各群勝率與招募季 CI 獨立計算，空族群顯示 null',()=>{
  const config={...DEFAULT_CONFIG,seasons:4,visaShare:.3},result=runBatch(config);
  const seasons=Array.from({length:4},(_,i)=>simulateSeason(config,null,i));
  for(const key of COHORTS)for(let k=0;k<7;k++){
    const x=result.cohorts[key][k],rates=seasons.map(s=>s.cohorts[key][k].wins/s.cohorts[key][k].n),mean=rates.reduce((a,b)=>a+b,0)/4;
    const half=1.96*Math.sqrt(rates.reduce((n,r)=>n+(r-mean)**2,0)/3/4);
    assert.equal(x.winRate,x.wins/x.n);assert.ok(Math.abs(x.ci-half)<1e-12);
    assert.equal(x.weekly[15],x.winRate);
    const y=result.cohorts[key==='required'?'unrestricted':'required'][k],all=result.stats[k];
    assert.ok(Math.abs(all.winRate-(x.n*x.winRate+y.n*y.winRate)/all.n)<1e-12);
  }
  const empty=runBatch({...config,visaShare:0,seasons:1});
  assert.ok(empty.cohorts.required.every(x=>x.n===0&&x.winRate===null&&x.ci===null&&x.visaRejectionRate===null));
  assert.ok(empty.cohorts.unrestricted.every(x=>x.ci===null));
});
test('簽證比例掃描保持共享市場與策略配置；舊掃描可轉換端點',()=>{
  const config={...DEFAULT_CONFIG,visaShare:.3};
  const plans=experimentPlans({config,mode:'sweep',sweepKey:'visaShare'});
  assert.deepEqual(plans.map(p=>p.config.visaShare),[.1,.2,.3,.4,.5]);
  for(const p of plans){assert.equal(p.config.population,700);assert.deepEqual(p.config.mixture,config.mixture);}
  assert.deepEqual(experimentPlans({config,mode:'sweep',sweepKey:'visa'}).map(p=>p.config.visaShare),[0,1]);
});
