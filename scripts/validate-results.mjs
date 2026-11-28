import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {DEFAULT_CONFIG,VERSION,SWEEPS} from '../dist/engine.js';
const baseline=JSON.parse(readFileSync('dist/baseline.json','utf8'));
const presets=JSON.parse(readFileSync('dist/presets.json','utf8'));
assert.equal(presets.ecology.length,5);
for(const [key,value] of Object.entries(presets.sweeps))assert.deepEqual(value.results.map(x=>x.value),SWEEPS[key].values);
const results=[baseline,...presets.ecology.map(x=>x.result),...Object.values(presets.sweeps).flatMap(x=>x.results.map(p=>p.result))];
assert.equal(results.length,26);
for(const r of results){
  assert.ok(['1.0.0',VERSION].includes(r.version));assert.equal(r.seasons,1000);assert.equal(r.config.seed,DEFAULT_CONFIG.seed);
  assert.equal(r.stats.reduce((n,s)=>n+s.n,0),700000);
  assert.equal(r.stats.reduce((n,s)=>n+s.wins,0),r.hires);
  assert.ok(r.fill>=0&&r.fill<=1);assert.ok(r.hires<=r.activeHC&&r.activeHC<=r.totalHC);
  for(const s of r.stats){assert.equal(s.winRate,s.n?s.wins/s.n:0);assert.equal(s.weekly[15],s.winRate);assert.ok(s.wins<=s.qualified&&s.qualified<=s.onsite&&s.onsite<=s.oa&&s.oa<=s.ats&&s.ats<=s.seen&&s.seen<=s.applications);}
}
assert.deepEqual(baseline.stats,presets.sweeps.aiReduction.results.find(x=>x.value===.2).result.stats);
assert.deepEqual(baseline.stats,presets.sweeps.visa.results.find(x=>x.value===false).result.stats);
assert.equal(baseline.replay.frames.length,17);
console.log('Verified 26 scenarios × 1,000 seasons: configuration, repeatability, population, HC, funnel and weekly totals.');
const large=JSON.parse(readFileSync('dist/large-baseline.json','utf8'));
assert.equal(large.version,'1.1.0');assert.equal(large.config.population,12000);assert.equal(large.seasons,100);assert.equal(large.stats.filter(s=>s.n).length,12);
assert.ok(large.stats.every(s=>s.n===100000));assert.ok(large.hires<=large.activeHC&&large.activeHC<=large.totalHC);
assert.ok(large.replay.frames.every(f=>f.agents.length===12000));
assert.equal(large.stats.reduce((n,s)=>n+s.wins,0),large.hires);
console.log('Verified expanded baseline: 12,000 people × 12 strategies × 100 seasons and full replay.');
const mixed=JSON.parse(readFileSync('dist/mixed-visa-baseline.json','utf8'));
assert.equal(mixed.version,'1.2.0');assert.equal(mixed.config.visaShare,.2);assert.equal(mixed.seasons,100);
assert.equal(mixed.cohorts.required.reduce((n,s)=>n+s.n,0),240000);assert.equal(mixed.cohorts.unrestricted.reduce((n,s)=>n+s.n,0),960000);
for(let k=0;k<12;k++)for(const field of ['n','wins','applications','visaRejected','seen','ats','oa','onsite','qualified'])assert.equal(mixed.stats[k][field],mixed.cohorts.required[k][field]+mixed.cohorts.unrestricted[k][field]);
assert.ok(mixed.hires<=mixed.activeHC&&mixed.activeHC<=mixed.totalHC);
assert.equal(mixed.replay.agents.filter(a=>a.needsSponsor).length,2400);
for(const a of mixed.replay.agents)if(a.gotOffer&&a.needsSponsor)assert.ok(mixed.replay.firms[a.firm].sponsor);
assert.ok(mixed.replay.frames.every(f=>f.agents.length===12000));
console.log('Verified mixed-visa baseline: 2,400 sponsored + 9,600 unrestricted participants × 100 seasons.');

const timed=JSON.parse(readFileSync('dist/timed-baseline.json','utf8'));
assert.equal(timed.version,'1.3.0');assert.equal(timed.config.timingMode,1);
assert.equal(timed.replay.frames.length,timed.config.weeks+1);
assert.ok(timed.stats.every(s=>s.weekly.length===timed.config.weeks));
assert.ok(timed.hires<=timed.activeHC);assert.equal(timed.weekly.at(-1).hires+timed.weekly.slice(0,-1).reduce((n,w)=>n+w.hires,0),timed.avgHires);
console.log('Verified timed baseline and historical model snapshots.');

const capped=JSON.parse(readFileSync('dist/capped-baseline.json','utf8'));
assert.equal(capped.version,VERSION);assert.equal(capped.config.referralMode,1);assert.equal(capped.config.referralShare,.25);
assert.equal(capped.config.population,12000);assert.equal(capped.seasons,100);
assert.equal(capped.stats.reduce((n,s)=>n+s.n,0),1200000);
assert.equal(capped.stats.reduce((n,s)=>n+s.wins,0),capped.hires);assert.ok(capped.hires<=capped.activeHC);
assert.equal(capped.replay.frames.length,capped.config.weeks+1);assert.ok(capped.replay.frames.every(f=>f.agents.length===12000));
for(let k=0;k<12;k++)for(const key of ['n','wins','referrals','referralProcessed','referralSeen'])assert.equal(capped.stats[k][key],capped.cohorts.required[k][key]+capped.cohorts.unrestricted[k][key]);
for(const s of capped.stats)assert.ok(s.referralSeen<=s.referralProcessed&&s.referralProcessed<=s.referrals);
for(const [,id,c,r,n,processed,pub] of capped.replay.reviewAudit){assert.equal(c,capped.replay.firms[id].review);assert.ok(processed<=r&&processed<=n&&processed+pub<=c);}
console.log('Verified capped baseline: shared company capacity, cohort referral counts, 100 seasons and full replay.');

const demo=JSON.parse(readFileSync('dist/demo-baseline.json','utf8'));
const saved=JSON.parse(readFileSync('docs/benchmarks/mixed-baseline-2026-11-28.json','utf8')).after;
const {replay,execution,...aggregate}=demo;
assert.equal(demo.version,VERSION);
assert.deepEqual(demo.config,saved.config);
assert.equal(createHash('sha256').update(JSON.stringify(aggregate)).digest('hex'),saved.aggregateSHA256);
assert.equal(demo.stats.filter(s=>s.n).length,12);
assert.equal(demo.stats.reduce((n,s)=>n+s.n,0),12000*1000);
assert.equal(demo.cohorts.required.reduce((n,s)=>n+s.n,0),1200*1000);
assert.equal(replay.frames.length,27);
assert.ok(replay.frames.every(f=>f.agents.length===12000));
console.log('Verified published demo: exact saved 1,000-season mixed baseline, twelve strategies and full 26-week replay.');
