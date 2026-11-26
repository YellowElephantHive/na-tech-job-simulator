import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateSeason,runBatch,DEFAULT_CONFIG,EXPERIMENTS,matchOffers,validateConfig} from '../dist/engine.js';
const c={...DEFAULT_CONFIG,seasons:3};
test('同一 seed 重現完整結果；不同 seed 產生不同路徑',()=>{
  assert.deepEqual(runBatch(c),runBatch(c));
  assert.notDeepEqual(runBatch(c).stats,runBatch({...c,seed:42}).stats);
});
test('700 人 / 150 公司、有限 HC、流水線和每週統計守恆',()=>{
  const s=simulateSeason(c,EXPERIMENTS[0].mix,0,true);
  assert.equal(s.agents.length,700);assert.equal(s.firms.length,150);assert.equal(s.frames.length,17);
  assert.equal(s.stats.reduce((n,x)=>n+x.n,0),700);assert.ok(s.hires<=s.activeHC);assert.ok(s.activeHC<=s.totalHC);
  assert.equal(s.frames[1].hires,0);assert.equal(s.frames[2].hires,0);
  for(const f of s.firms){const hires=s.agents.filter(a=>a.firm===f.id).length;assert.equal(hires,f.capacity-f.remaining);assert.ok(f.remaining>=0);if(f.ghost)assert.equal(hires,0);}
  for(const x of s.stats){assert.ok(x.wins<=x.qualified);assert.ok(x.qualified<=x.onsite);assert.ok(x.onsite<=x.oa);assert.ok(x.oa<=x.ats);assert.ok(x.ats<=x.seen);assert.ok(x.seen<=x.applications);}
  s.frames.forEach(f=>{assert.equal(f.agents.length,700);assert.equal(f.cumulative,f.agents.filter(a=>a[2]===4).length);});
});
test('無贊助企業時，需要簽證者完全被硬過濾',()=>{
  const s=simulateSeason({...c,visa:true,sponsorBig:0,sponsorTier2:0,sponsorSmall:0});
  assert.equal(s.hires,0);assert.equal(s.stats.reduce((n,x)=>n+x.ats,0),0);
  assert.ok(s.stats.every(x=>x.applications===x.visaRejected));
});
test('全幽靈職缺不會發出 Offer；初階削減只縮減 junior HC',()=>{
  assert.equal(simulateSeason({...c,ghostRate:1}).hires,0);
  const s=simulateSeason({...c,aiReduction:1},EXPERIMENTS[0].mix,0,true);
  for(const f of s.firms)assert.equal(f.capacity,f.junior?0:[3,2,1][f.tier]);
});
test('100% OA 偵測時，作弊策略無法取得 Offer',()=>{
  const s=simulateSeason({...c,detectOA:1},[0,0,0,0,0,1,0],0,true);
  assert.equal(s.hires,0);assert.ok(s.stats[5].detected>0);assert.ok(s.agents.every(a=>a.blacklists<=150));
});
test('候補遞補：最高 tier 被接受，釋出名額給下一人',()=>{
  const firms=[{tier:0,remaining:1},{tier:1,remaining:1},{tier:2,remaining:1}],agents=[{gotOffer:false},{gotOffer:false},{gotOffer:false}];
  const m=matchOffers([[{id:0,score:.9}],[{id:0,score:.95},{id:1,score:.7}],[{id:1,score:.8},{id:2,score:.6}]],firms,agents);
  assert.deepEqual([...m.held],[0,1,2]);assert.deepEqual([...m.used],[1,1,1]);
});
test('混合、純種和 90/10 入侵人數精確',()=>{
  for(const ex of EXPERIMENTS){const s=simulateSeason(c,ex.mix);assert.equal(s.stats.reduce((n,x)=>n+x.n,0),700);if(ex.id==='mixed')assert.ok(s.stats.every(x=>x.n===100));if(ex.id==='networkInvasion'){assert.equal(s.stats[0].n,630);assert.equal(s.stats[2].n,70);}}
});
test('95% 區間以招募季為群集；單季不偽造區間',()=>{
  const single=runBatch({...c,seasons:1});assert.equal(single.stats[0].ci,null);
  const multiple=runBatch(c);assert.ok(multiple.stats.every(x=>x.ci>=0));
  for(const x of multiple.stats)assert.equal(x.winRate,x.wins/x.n);
});
test('拒絕無效參數',()=>{assert.throws(()=>validateConfig({seasons:0}));assert.throws(()=>validateConfig({detectOA:2}));assert.throws(()=>validateConfig({seed:-1}));});
