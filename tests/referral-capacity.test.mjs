import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DEFAULT_CONFIG,validateConfig,reviewPlan,referralLimit,random,simulateSeason,runBatch} from '../dist/engine.js';
import {experimentPlans} from '../dist/experiments.js';
import {resultCSV} from '../dist/result-data.js';

test('referral slots share the total budget and unused slots return to public applications',()=>{
  const pubs=Array.from({length:100},(_,i)=>i),refs=Array.from({length:20},(_,i)=>100+i);
  assert.deepEqual([23,15,11].map(c=>referralLimit(c,.25)),[6,4,3]);
  for(const [n,share,expectedRef,expectedPub] of [[20,.25,4,11],[2,.25,2,13],[0,.25,0,15],[20,0,0,15],[20,1,15,0]]){
    const p=reviewPlan([...pubs],refs.slice(0,n),15,share,random(2026));
    assert.equal(p.refs.length,expectedRef);assert.equal(p.pubs.length,expectedPub);
    assert.equal(new Set([...p.refs,...p.pubs]).size,expectedRef+expectedPub);
  }
  assert.equal(reviewPlan([],refs,15,.25,random(1)).refs.length,4);
});
test('oversubscribed referrals are sampled without position privilege',()=>{
  const frequencies=Array(20).fill(0),r=random(42);
  for(let i=0;i<5000;i++)for(const id of reviewPlan([],Array.from({length:20},(_,k)=>k),12,.25,r).refs)frequencies[id]++;
  for(const n of frequencies)assert.ok(Math.abs(n-750)<100);
});
test('every company-week respects both caps; cohort referral counts reconcile with audits',()=>{
  for(const referralShare of [0,.1,.25,.5,1]){
    const s=simulateSeason({...DEFAULT_CONFIG,population:1400,strategyCount:12,weeks:26,referralShare},null,0,true);
    let sent=0,processed=0,publicSeen=0;
    for(const [week,id,capacity,cap,referrals,refCount,pubCount] of s.reviewAudit){
      assert.ok(week>=1&&week<=26);assert.equal(capacity,s.firms[id].review);
      assert.equal(cap,referralLimit(capacity,referralShare));
      assert.ok(refCount<=cap&&refCount<=referrals);assert.ok(refCount+pubCount<=capacity);
      sent+=referrals;processed+=refCount;publicSeen+=pubCount;
    }
    assert.equal(s.stats.reduce((n,x)=>n+x.referrals,0),sent);
    assert.equal(s.stats.reduce((n,x)=>n+x.referralProcessed,0),processed);
    assert.equal(s.stats.reduce((n,x)=>n+x.seen-x.referralSeen,0),publicSeen);
    for(let k=0;k<12;k++)for(const field of ['referrals','referralProcessed','referralSeen'])assert.equal(s.stats[k][field],s.cohorts.required[k][field]+s.cohorts.unrestricted[k][field]);
    for(const x of s.stats){assert.ok(x.referralSeen<=x.referralProcessed&&x.referralProcessed<=x.referrals);assert.ok(x.referrals<=x.applications-x.visaRejected);}
    if(!referralShare)assert.equal(processed,0);
  }
});
test('legacy mode reproduces original v1.3 mixed-sponsorship paths including the hybrid boundary',()=>{
  const fixture=JSON.parse(readFileSync(new URL('./fixtures/referral-legacy-v1.3.json',import.meta.url)));
  const strip=({referrals,referralProcessed,referralSeen,...s})=>s;
  for(const {config,digest} of fixture.cases){
    const season=simulateSeason({...config,referralMode:0},null,0,true);
    assert.ok(season.stats.every(s=>s.referrals===s.referralProcessed));
    season.stats=season.stats.map(strip);
    for(const key of Object.keys(season.cohorts))season.cohorts[key]=season.cohorts[key].map(strip);
    assert.equal(createHash('sha256').update(JSON.stringify(season)).digest('hex'),digest);
  }
});
test('capacity settings validate and sweeps always enable the bounded model',()=>{
  assert.equal(validateConfig({}).referralMode,1);assert.equal(validateConfig({}).referralShare,.25);
  for(const referralShare of [-.1,1.1,null,'0.25',NaN])assert.throws(()=>validateConfig({referralShare}));
  for(const referralMode of [-1,2,null,true])assert.throws(()=>validateConfig({referralMode}));
  const plans=experimentPlans({config:{referralMode:0},mode:'sweep',sweepKey:'referralShare'});
  assert.deepEqual(plans.map(p=>p.config.referralShare),[.1,.25,.5]);assert.ok(plans.every(p=>p.config.referralMode===1));
});
test('aggregation and exports preserve referral numerators, denominators and policy',()=>{
  const r=runBatch({...DEFAULT_CONFIG,seasons:2,strategyCount:12});
  assert.ok(r.replay.reviewAudit.length>0);
  for(const key of ['required','unrestricted'])for(const s of r.cohorts[key])assert.ok(s.referralSeen<=s.referralProcessed&&s.referralProcessed<=s.referrals);
  const csv=resultCSV([{label:'內推容量',result:r}]);
  for(const field of ['referral_mode','referral_share','referrals_per_season','referral_processed_per_season','referral_overflow_rate'])assert.ok(csv.includes('"'+field+'"'));
});
