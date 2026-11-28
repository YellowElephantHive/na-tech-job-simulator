import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {VERSION,validateConfig,countsFromMix,sponsorshipCounts} from '../dist/engine.js';
import {normalizeFree,replicatorStep,convergence,meanShares,roundedCandidate} from '../experiments/evolution.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const hash=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const close=(a,b)=>{assert.equal(a.length,b.length);a.forEach((x,k)=>assert.ok(Math.abs(x-b[k])<1e-10,`Mismatch at ${k}: ${x} vs ${b[k]}`));};
const folder='outputs/referral-evolution-2026-11-28',partial=process.argv.includes('--partial');
const specification=await read('docs/scenarios/referral-evolution-2026-11-28.json');
const old=await read('docs/scenarios/hybrid-evolution-2026-11-28.json');
assert.deepEqual(specification.evolution,old.evolution);
for(const [k,v] of Object.entries(old.config))assert.deepEqual(specification.config[k],v,k);
assert.equal(specification.config.referralMode,1);assert.equal(specification.config.referralShare,.25);
const learning=await read(folder+(partial?'/trajectory.json':'/learning-result.json')),options=specification.evolution,base=validateConfig(specification.config);
assert.deepEqual(learning.specification,specification);assert.equal(learning.version,VERSION);
for(const [p,h] of Object.entries(learning.sourceHashes))assert.equal(hash(await readFile(p,'utf8')),h,p);
close(learning.rounds[0].shares,normalizeFree(base.mixture,options.floor,options.freeStrategies));
for(const record of learning.rounds){
  const raw=await read(folder+`/round-${String(record.round).padStart(3,'0')}.json`);
  assert.equal(hash(raw),record.hash);assert.equal(raw.seasons,options.seasonsPerRound);assert.equal(record.seed,raw.config.seed);assert.equal(raw.config.seed,(base.seed+Math.imul(record.round+1,32452843))>>>0);
  for(const [k,v] of Object.entries(base))if(!['mixture','seed','seasons'].includes(k))assert.deepEqual(raw.config[k],v,k);
  close(raw.config.mixture,record.shares);
  const counts=countsFromMix(base.population,record.shares),sponsored=sponsorshipCounts(counts,base.visaShare);
  assert.deepEqual(record.marketPeople,counts);assert.deepEqual(record.requiredCounts,sponsored.map(n=>n*record.seasons));
  assert.equal(record.shares[0],20);assert.equal(record.shares[5],1);assert.ok(Math.abs(record.shares.reduce((a,b)=>a+b,0)-100)<1e-10);
  assert.equal(raw.stats.reduce((n,s)=>n+s.n,0),12000*record.seasons);assert.equal(raw.hires,raw.stats.reduce((n,s)=>n+s.wins,0));assert.ok(raw.hires<=raw.activeHC);
  for(let k=0;k<12;k++){
    const s=raw.cohorts.required[k];assert.equal(s.n,record.requiredCounts[k]);assert.equal(s.wins,record.requiredWins[k]);assert.equal(s.winRate,record.rates[k]);assert.equal(s.ci,record.ci[k]);
    for(const field of ['n','wins','referrals','referralProcessed','referralSeen'])assert.equal(raw.stats[k][field],raw.cohorts.required[k][field]+raw.cohorts.unrestricted[k][field]);
  }
  const power=options.phases.filter(p=>record.round>=p.startRound).at(-1).selectionPower;assert.equal(record.selectionPower,power);
  close(record.nextShares,replicatorStep(record.shares,record.rates,{...options,selectionPower:power}));
  if(record.round)close(record.shares,learning.rounds[record.round-1].nextShares);
}
if(partial){console.log(`Verified all ${learning.rounds.length} saved rounds: sources, market parameters, counts, fitness, updates and hashes.`);process.exit(0);}
assert.ok(learning.rounds.length>=options.minRounds);assert.ok(learning.rounds.length<=options.maxRounds);
assert.deepEqual(learning.status,convergence(learning.rounds,options));assert.ok(learning.status.stable);
assert.deepEqual(learning.candidate,roundedCandidate(meanShares(learning.rounds.slice(-options.window)),options));
const report=await read('docs/benchmarks/referral-evolution-2026-11-28.json');assert.deepEqual(report.learning,learning);
for(const [name,summary] of [['final',report.final],['invasion',report.jointInvasion]]){
  const r=await read(folder+'/'+name+'.json'),{replay,execution,...raw}=r;
  assert.equal(hash(raw),summary.hash);assert.equal(r.version,VERSION);assert.equal(r.seasons,1000);
  for(const [k,v] of Object.entries(base))if(!['mixture','seed','seasons'].includes(k))assert.deepEqual(r.config[k],v,k);
  assert.equal(replay.frames.length,27);assert.ok(replay.frames.every(f=>f.agents.length===12000));
  for(const [,j,c,cap,n,ref,pub] of replay.reviewAudit){assert.equal(c,replay.firms[j].review);assert.ok(ref<=cap&&ref<=n&&ref+pub<=c);}
  for(let k=0;k<12;k++){assert.equal(summary.required[k].n,r.cohorts.required[k].n);assert.equal(summary.required[k].wins,r.cohorts.required[k].wins);}
}
assert.deepEqual((await read('outputs/local-last-result.json')),await read(folder+'/final.json'));
const view=await read('dist/referral-evolution.json');assert.deepEqual(view.candidate,learning.candidate.shares);assert.equal(view.rounds.length,learning.rounds.length);
assert.deepEqual(view.rounds,learning.rounds.map(r=>({round:r.round+1,shares:r.shares,rates:r.rates})));
assert.deepEqual(view.config,report.final.config);assert.deepEqual(view.previous,report.previous.shares);
console.log(`Verified ${learning.rounds.length} complete evolution rounds, original parameters and update rules, source/result hashes, cohort counts, independent validation, and saved UI data.`);
