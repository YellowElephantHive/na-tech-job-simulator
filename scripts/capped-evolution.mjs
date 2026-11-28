import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {runLocal} from '../local/runner.mjs';
import {VERSION,STRATEGIES,validateConfig} from '../dist/engine.js';
import {replicatorStep,convergence,meanShares,roundedCandidate,normalizeFree} from '../experiments/evolution.mjs';

const folder='outputs/referral-evolution-2026-11-28';await mkdir(folder,{recursive:true});
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const save=async(p,v)=>{await writeFile(p+'.tmp',JSON.stringify(v,null,2)+'\n');await rename(p+'.tmp',p);};
const hash=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const specification=await read('docs/scenarios/referral-evolution-2026-11-28.json');
assert.equal(specification.modelVersion,VERSION);
const base=validateConfig(specification.config),options=specification.evolution,validation=specification.validation;
const sourceHashes=Object.fromEntries(await Promise.all(['dist/engine.js','experiments/evolution.mjs','dist/experiments.js','local/runner.mjs','local/season-worker.mjs'].map(async p=>[p,hash(await readFile(p,'utf8'))])));
const verify=r=>{
  assert.equal(r.version,VERSION);
  for(const [k,v] of Object.entries(base))if(!['mixture','seasons','seed'].includes(k))assert.deepEqual(r.config[k],v,k);
  assert.equal(r.stats.reduce((n,s)=>n+s.n,0),12000*r.seasons);assert.equal(r.cohorts.required.reduce((n,s)=>n+s.n,0),1200*r.seasons);
  assert.equal(r.stats[0].n/r.seasons,2400);assert.equal(r.stats[5].n/r.seasons,120);
  for(const s of r.stats)assert.ok(s.referralSeen<=s.referralProcessed&&s.referralProcessed<=s.referrals);
};
const compact=r=>{verify(r);const {replay,execution,...raw}=r;return {version:r.version,config:r.config,seasons:r.seasons,hash:hash(raw),execution,avgHC:r.avgHC,avgHires:r.avgHires,fill:r.fill,marketPeople:r.stats.map(s=>s.n/r.seasons),required:r.cohorts.required.map(s=>({id:s.id,name:STRATEGIES[s.id].name,n:s.n,wins:s.wins,winRate:s.winRate,ci:s.ci,medianWeek:s.medianWeek}))};};
const checkTrajectory=t=>{assert.deepEqual(t.specification,specification);assert.deepEqual(t.sourceHashes,sourceHashes);};

async function probe(config){
  const priorPath='outputs/referral-capacity-2026-11-28/cap25-probe.json';
  try{const prior=await read(priorPath);if(prior.engineSHA===sourceHashes['dist/engine.js']&&JSON.stringify(prior.result.config)===JSON.stringify(config)){verify(prior.result);await save(folder+'/invasion.json',prior.result);return {result:prior.result,reusedFrom:priorPath};}}catch(e){if(e.code!=='ENOENT')throw e;}
  const done=await runLocal({mode:'mixed',backend:'metal',workers:options.workers,config},{onProgress:p=>{if(p.done%200===0)console.log(`invasion: ${p.done}/${p.total}`);}});
  const result=done.results[0].result;verify(result);await save(folder+'/invasion.json',result);return {result,reusedFrom:null};
}
async function finalExperiment(config){
  const request={modelVersion:VERSION,mode:'mixed',backend:'metal',workers:options.workers,config};
  await save('docs/scenarios/referral-evolved-candidate-2026-11-28.json',request);
  const response=await fetch('http://127.0.0.1:4180/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
  if(!response.ok)throw Error(await response.text());
  let buffer='',result=null;const decoder=new TextDecoder();
  for await(const chunk of response.body){buffer+=decoder.decode(chunk,{stream:true});let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line.trim())continue;const m=JSON.parse(line);if(m.type==='error')throw Error(m.message);if(m.type==='progress'&&m.done%200===0)console.log(`final: ${m.done}/${m.total}`);if(m.type==='done')result=m.results[0].result;}}
  assert.ok(result);verify(result);assert.deepEqual(result.config,config);assert.equal(result.replay.frames.length,27);assert.ok(result.replay.frames.every(f=>f.agents.length===12000));
  await save(folder+'/final.json',result);return result;
}

const stage=process.argv[2]||'learn';
if(stage==='learn'){
  let rounds=[];try{const prior=await read(folder+'/trajectory.json');checkTrajectory(prior);rounds=prior.rounds;}catch(e){if(e.code!=='ENOENT')throw e;}
  let shares=rounds.length?rounds.at(-1).nextShares:normalizeFree(base.mixture,options.floor,options.freeStrategies);
  while(rounds.length<options.maxRounds&&!(rounds.length>=options.minRounds&&convergence(rounds,options).stable)){
    const round=rounds.length,selectionPower=options.phases.filter(p=>round>=p.startRound).at(-1).selectionPower;
    const config={...base,mixture:shares,seasons:options.seasonsPerRound,seed:(base.seed+Math.imul(round+1,32452843))>>>0};
    const done=await runLocal({config,mode:'mixed',backend:'metal',workers:options.workers});
    const r=done.results[0].result;verify(r);const stats=r.cohorts.required,rates=stats.map(s=>s.winRate??0),nextShares=replicatorStep(shares,rates,{...options,selectionPower});
    const {replay,execution,...raw}=r;
    const record={round,selectionPower,shares:[...shares],nextShares,rates,ci:stats.map(s=>s.ci),requiredCounts:stats.map(s=>s.n),requiredWins:stats.map(s=>s.wins),marketPeople:r.stats.map(s=>s.n/r.seasons),seed:config.seed,seasons:r.seasons,seconds:execution.seconds,hash:hash(raw)};
    rounds.push(record);shares=nextShares;const status=convergence(rounds,options);
    await save(folder+`/round-${String(round).padStart(3,'0')}.json`,raw);
    await save(folder+'/trajectory.json',{version:VERSION,specification,sourceHashes,rounds,status});
    console.log(JSON.stringify({round:round+1,shares:record.shares.map(v=>+v.toFixed(2)),rates:rates.map(v=>+(100*v).toFixed(2)),drift:status.drift,stable:status.stable,seconds:execution.seconds}));
  }
  const status=convergence(rounds,options),candidate=roundedCandidate(meanShares(rounds.slice(-options.window)),options);
  await save(folder+'/learning-result.json',{version:VERSION,specification,sourceHashes,rounds,status,candidate});
  console.log(JSON.stringify({complete:true,rounds:rounds.length,status,candidate}));
}else if(stage==='validate'){
  const learning=await read(folder+'/learning-result.json');checkTrajectory(learning);assert.ok(learning.status.stable,'Numerical stopping criterion not met');
  const candidate=learning.candidate,active=options.freeStrategies.filter(k=>candidate.weights[k]>0),absent=options.freeStrategies.filter(k=>!candidate.weights[k]);
  const mix=candidate.shares.map((p,k)=>active.includes(k)?p*(79-absent.length*validation.invasionShare)/79:absent.includes(k)?validation.invasionShare:p);
  const invasionConfig=validateConfig({...base,mixture:roundedCandidate(mix,{...options,removeBelow:0}).weights,seasons:validation.seasons,seed:validation.invasionSeed});
  await save('docs/scenarios/referral-evolved-invasion-2026-11-28.json',{modelVersion:VERSION,mode:'mixed',backend:'metal',workers:options.workers,config:invasionConfig});
  const final=await finalExperiment(validateConfig({...base,mixture:candidate.weights,seasons:validation.seasons,seed:validation.seed})),invasion=await probe(invasionConfig);
  const prior=await read(specification.comparison);
  const report={modelVersion:VERSION,adaptationVersion:specification.adaptationVersion,sourceHashes,learning,active,absent,final:compact(final),jointInvasion:compact(invasion.result),previous:{modelVersion:prior.modelVersion,shares:prior.learning.candidate.shares,rounds:prior.learning.rounds.length,final:prior.final},validationReuse:{finalServerCache:final.execution.cacheHit,invasionFrom:invasion.reusedFrom},learningSeasons:learning.rounds.reduce((n,r)=>n+r.seasons,0)};
  report.newSeasons=report.learningSeasons+(final.execution.cacheHit?0:final.seasons)+(invasion.reusedFrom?0:invasion.result.seasons);
  report.validationSeasons=final.seasons+invasion.result.seasons;
  await save('docs/benchmarks/referral-evolution-2026-11-28.json',report);
  const view={version:VERSION,config:final.config,rounds:learning.rounds.map(r=>({round:r.round+1,shares:r.shares,rates:r.rates})),floor:options.floor,status:learning.status,candidate:candidate.shares,previous:report.previous.shares,learningSeasons:report.learningSeasons,validationSeasons:report.validationSeasons,final:report.final.required.filter(s=>s.n),newSeasons:report.newSeasons};
  await save('dist/referral-evolution.json',view);
  console.log(JSON.stringify({complete:true,shares:candidate.shares,changed:JSON.stringify(candidate.shares)!==JSON.stringify(report.previous.shares),newSeasons:report.newSeasons,validationReuse:report.validationReuse}));
}else throw Error('Expected learn or validate');
