import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_CONFIG,simulateSeason,runBatch,validateConfig,COHORTS} from '../dist/engine.js';
import {resultCSV} from '../dist/result-data.js';

test('waiting stages enforce elapsed time, finite HC, and funnel conservation',()=>{
  const s=simulateSeason({...DEFAULT_CONFIG,weeks:26},null,0,true);
  assert.equal(s.frames.length,27);assert.equal(s.weekly.length,26);
  assert.ok(s.frames.slice(0,5).every(f=>f.hires===0));assert.ok(s.hires>0);
  for(const a of s.agents)if(a.gotOffer){
    const elapsed=a.offerWeek-a.offerApplicationWeek;
    assert.ok(elapsed>=4&&elapsed<=10);assert.ok(a.firstReplyWeek<a.offerWeek);
    assert.ok(a.offerWeek<=26);assert.ok(!s.firms[a.firm].ghost);
  }
  for(const f of s.firms){assert.ok(f.remaining>=0);assert.equal(s.agents.filter(a=>a.firm===f.id).length,f.capacity-f.remaining);}
  for(const key of COHORTS)for(const x of s.cohorts[key]){
    assert.ok(x.wins<=x.qualified&&x.qualified<=x.onsite&&x.onsite<=x.oa&&x.oa<=x.ats&&x.ats<=x.seen);
    assert.ok(x.pendingAtEnd>=0&&x.pendingAtEnd<=x.n-x.wins);
    if(x.ats)assert.ok(x.replyWait/x.ats>=1&&x.replyWait/x.ats<=4);
    assert.ok(Number.isFinite(x.applicationTime));
  }
});

test('extending to 26 weeks preserves the entire first 16 weeks',()=>{
  const short=simulateSeason(DEFAULT_CONFIG,null,0,true),long=simulateSeason({...DEFAULT_CONFIG,weeks:26},null,0,true);
  assert.deepEqual(long.frames.slice(0,17),short.frames);
  assert.deepEqual(long.weekly.slice(0,16),short.weekly);
  assert.ok(long.hires>=short.hires);
  assert.ok(short.stats.some(s=>s.pendingAtEnd>0));
});

test('slow response, interviews, and decision each delay completion',()=>{
  const s=simulateSeason({...DEFAULT_CONFIG,weeks:26,responseWeeks:6,interviewWeeks:6,offerDelayWeeks:4},null,0,true);
  assert.ok(s.frames.slice(0,15).every(f=>f.hires===0));assert.ok(s.hires>0);
  for(const a of s.agents)if(a.gotOffer)assert.ok(a.offerWeek-a.offerApplicationWeek>=14);
});

test('waiting does not prevent other applications and continues preparation',()=>{
  const s=simulateSeason({...DEFAULT_CONFIG,responseWeeks:6},null,0,true);
  assert.equal(s.frames[1].ats,0);assert.equal(s.frames[2].ats,0);
  assert.ok(s.frames[2].applications>0);assert.ok(s.frames[3].applications>0);
  assert.ok(s.frames[2].agents.some(a=>a[2]===1));
});

test('26-week aggregation, cohort medians, and exports retain timing metadata',()=>{
  const config={...DEFAULT_CONFIG,weeks:26,seasons:3},r=runBatch(config);
  assert.equal(r.weekly.length,26);assert.equal(r.replay.frames.length,27);
  for(const key of COHORTS)for(const s of r.cohorts[key]){
    assert.equal(s.weekly.length,26);if(!s.n)continue;
    assert.equal(s.weekly.at(-1),s.winRate);
    const samples=[];for(let i=0;i<3;i++)samples.push(...simulateSeason(config,null,i).cohorts[key][s.id].offerWeeks);
    samples.sort((a,b)=>a-b);const n=samples.length;
    assert.equal(s.medianWeek,n?(samples[(n-1)>>1]+samples[n>>1])/2:null);
    assert.equal(s.populationMedianWeek,s.winRate<.5?null:s.weekly.findIndex(v=>v>=.5)+1);
  }
  const csv=resultCSV([{label:'半年',result:r}]);
  for(const name of ['weeks','timing_mode','mean_response_weeks','pending_people_per_season','population_median_week'])assert.ok(csv.includes('"'+name+'"'));
});

test('reject invalid horizons and waiting parameters',()=>{
  for(const weeks of [0,15,27,26.5,null])assert.throws(()=>validateConfig({weeks}));
  for(const bad of [{timingMode:2},{responseWeeks:0},{interviewWeeks:1},{offerDelayWeeks:0}])assert.throws(()=>validateConfig(bad));
});
