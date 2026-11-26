import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_CONFIG,VERSION,SWEEPS} from '../dist/engine.js';
const baseline=JSON.parse(readFileSync('dist/baseline.json','utf8'));
const presets=JSON.parse(readFileSync('dist/presets.json','utf8'));
assert.equal(presets.ecology.length,5);
for(const [key,definition] of Object.entries(SWEEPS))assert.deepEqual(presets.sweeps[key].results.map(x=>x.value),definition.values);
const results=[baseline,...presets.ecology.map(x=>x.result),...Object.values(presets.sweeps).flatMap(x=>x.results.map(p=>p.result))];
assert.equal(results.length,26);
for(const r of results){
  assert.equal(r.version,VERSION);assert.equal(r.seasons,1000);assert.equal(r.config.seed,DEFAULT_CONFIG.seed);
  assert.equal(r.stats.reduce((n,s)=>n+s.n,0),700000);
  assert.equal(r.stats.reduce((n,s)=>n+s.wins,0),r.hires);
  assert.ok(r.fill>=0&&r.fill<=1);assert.ok(r.hires<=r.activeHC&&r.activeHC<=r.totalHC);
  for(const s of r.stats){assert.equal(s.winRate,s.n?s.wins/s.n:0);assert.equal(s.weekly[15],s.winRate);assert.ok(s.wins<=s.qualified&&s.qualified<=s.onsite&&s.onsite<=s.oa&&s.oa<=s.ats&&s.ats<=s.seen&&s.seen<=s.applications);}
}
assert.deepEqual(baseline.stats,presets.sweeps.aiReduction.results.find(x=>x.value===.2).result.stats);
assert.deepEqual(baseline.stats,presets.sweeps.visa.results.find(x=>x.value===false).result.stats);
assert.equal(baseline.replay.frames.length,17);
console.log('Verified 26 scenarios × 1,000 seasons: configuration, repeatability, population, HC, funnel and weekly totals.');
