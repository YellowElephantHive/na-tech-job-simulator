import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {runLocal} from '../local/runner.mjs';
import {VERSION,STRATEGIES,validateConfig} from '../dist/engine.js';
import {replicatorStep,convergence,meanShares,roundedCandidate,normalizeFree} from '../experiments/evolution.mjs';

const folder='outputs/hybrid-evolution-2026-11-28';
await mkdir(folder,{recursive:true});
const specification=JSON.parse(await readFile('docs/scenarios/hybrid-evolution-2026-11-28.json','utf8'));
assert.equal(specification.modelVersion,VERSION);
const base=validateConfig(specification.config),options=specification.evolution,validation=specification.validation;
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const save=async(path,value)=>{await writeFile(path+'.tmp',JSON.stringify(value,null,2)+'\n');await rename(path+'.tmp',path);};
const read=async(path)=>JSON.parse(await readFile(path,'utf8'));
const verify=r=>{
  assert.equal(r.version,VERSION);
  for(const [key,value] of Object.entries(base))if(!['mixture','seasons','seed'].includes(key))assert.deepEqual(r.config[key],value,key);
  assert.equal(r.stats.reduce((n,s)=>n+s.n,0),12000*r.seasons);
  assert.equal(r.cohorts.required.reduce((n,s)=>n+s.n,0),1200*r.seasons);
  assert.equal(r.stats[0].n/r.seasons,2400);assert.equal(r.stats[5].n/r.seasons,120);
};
const compact=r=>{
  verify(r);const {replay,execution,...raw}=r;
  return {version:r.version,config:r.config,seasons:r.seasons,hash:hash(raw),execution,avgHC:r.avgHC,avgHires:r.avgHires,fill:r.fill,
    required:r.cohorts.required.map(s=>({id:s.id,name:STRATEGIES[s.id].name,n:s.n,wins:s.wins,winRate:s.winRate,ci:s.ci,medianWeek:s.medianWeek})),
    marketPeople:r.stats.map(s=>s.n/r.seasons)};
};
async function localExperiment(name,config){
  config=validateConfig(config);const path=folder+'/'+name+'.json';
  try{const cached=await read(path);assert.deepEqual(cached.config,config);verify(cached);return cached;}catch(e){if(e.code!=='ENOENT')throw e;}
  let last=-1;
  const done=await runLocal({mode:'mixed',backend:'metal',workers:4,config},{onProgress:p=>{const bucket=Math.floor(p.done/200);if(bucket!==last){last=bucket;console.log(`${name}: ${p.done}/${p.total}`);}}});
  const r=done.results[0].result;verify(r);await save(path,r);return r;
}
async function apiExperiment(config){
  const request={modelVersion:VERSION,mode:'mixed',backend:'metal',workers:4,config:validateConfig(config)};
  await save('docs/scenarios/hybrid-candidate-2026-11-28.json',request);
  const response=await fetch('http://127.0.0.1:4180/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
  if(!response.ok)throw Error(await response.text());
  let buffer='',done=null,last=-1;const decoder=new TextDecoder();
  for await(const chunk of response.body){buffer+=decoder.decode(chunk,{stream:true});let end;while((end=buffer.indexOf('\n'))>=0){
    const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line.trim())continue;
    const m=JSON.parse(line);if(m.type==='error')throw Error(m.message);
    if(m.type==='progress'&&Math.floor(m.done/200)!==last){last=Math.floor(m.done/200);console.log(`final: ${m.done}/${m.total}`);}
    if(m.type==='done')done=m;
  }}
  if(!done)throw Error('Missing completed final result');
  const r=done.results[0].result;verify(r);assert.deepEqual(r.config,request.config);
  assert.equal(r.replay.frames.length,27);assert.ok(r.replay.frames.every(f=>f.agents.length===12000));
  await save(folder+'/final.json',r);return r;
}

const stage=process.argv[2]||'learn';
if(stage==='learn'){
  let rounds=[];
  try{const saved=await read(folder+'/trajectory.json');assert.deepEqual(saved.specification,specification);rounds=saved.rounds;}catch(e){if(e.code!=='ENOENT')throw e;}
  let shares=rounds.length?rounds.at(-1).nextShares:normalizeFree(base.mixture,options.floor,options.freeStrategies);
  const stopped=rounds.length>=options.minRounds&&convergence(rounds,options).stable;
  for(let round=rounds.length;!stopped&&round<options.maxRounds;round++){
    const selectionPower=options.phases.filter(p=>round>=p.startRound).at(-1).selectionPower;
    const config={...base,mixture:shares,seasons:options.seasonsPerRound,seed:(base.seed+Math.imul(round+1,32452843))>>>0};
    const done=await runLocal({config,mode:'mixed',backend:'metal',workers:options.workers});
    const r=done.results[0].result;verify(r);const stats=r.cohorts.required;
    const rates=stats.map(s=>s.winRate??0),nextShares=replicatorStep(shares,rates,{...options,selectionPower});
    const {replay,execution,...raw}=r;
    const record={round,selectionPower,shares:[...shares],nextShares,rates,ci:stats.map(s=>s.ci),requiredCounts:stats.map(s=>s.n),requiredWins:stats.map(s=>s.wins),marketPeople:r.stats.map(s=>s.n/r.seasons),seed:config.seed,seasons:r.seasons,seconds:execution.seconds,hash:hash(raw)};
    rounds.push(record);shares=nextShares;const status=convergence(rounds,options);
    await save(folder+`/round-${String(round).padStart(3,'0')}.json`,raw);
    await save(folder+'/trajectory.json',{version:VERSION,specification,rounds,status});
    console.log(JSON.stringify({round:round+1,power:selectionPower,shares:record.shares.map(v=>+v.toFixed(2)),rates:rates.map(v=>+(100*v).toFixed(2)),drift:status.drift,stable:status.stable,seconds:execution.seconds}));
    if(round+1>=options.minRounds&&status.stable)break;
  }
  const status=convergence(rounds,options),candidate=roundedCandidate(meanShares(rounds.slice(-options.window)),options);
  await save(folder+'/learning-result.json',{version:VERSION,specification,rounds,status,candidate});
  console.log(JSON.stringify({completed:true,rounds:rounds.length,status,candidate}));
}else if(stage==='legacy-invasion'){
  const mixture=Array(12).fill(0);mixture[0]=20;mixture[5]=1;mixture[2]=78;mixture[9]=1;
  const result=await localExperiment('legacy-invasion',{...base,mixture,seasons:validation.legacyInvasionSeasons,seed:validation.legacyInvasionSeed});
  console.log(JSON.stringify({legacyInvasion:compact(result)}));
}else if(stage==='probe-hybrid'){
  // Run the already specified return test while learning continues. Validation
  // reuses this result only when the learned candidate implies this exact mix.
  const mixture=Array(12).fill(1);mixture[0]=20;mixture[5]=1;mixture[9]=70;
  const probe=roundedCandidate(mixture,{...options,removeBelow:0});
  const result=await localExperiment('joint-invasion',{...base,mixture:probe.weights,seasons:validation.seasons,seed:validation.invasionSeed});
  console.log(JSON.stringify({jointInvasion:compact(result)}));
}else if(stage==='prepare-final'){
  const trajectory=await read(folder+'/trajectory.json');assert.deepEqual(trajectory.specification,specification);
  assert.ok(trajectory.status.stable,'Wait for a numerically stable candidate');
  const candidate=roundedCandidate(meanShares(trajectory.rounds.slice(-options.window)),options);
  const result=await apiExperiment({...base,mixture:candidate.weights});
  await save(folder+'/prepared-final.json',{candidate,result:compact(result)});
  console.log(JSON.stringify({prepared:true,candidate,required:compact(result).required.filter(s=>s.n)}));
}else if(stage==='validate'){
  const learning=await read(folder+'/learning-result.json');assert.deepEqual(learning.specification,specification);
  assert.ok(learning.status.stable,'Numerical stopping criterion not met; inspect before validation');
  const candidate=learning.candidate,active=options.freeStrategies.filter(k=>candidate.weights[k]>0),absent=options.freeStrategies.filter(k=>!candidate.weights[k]);
  const mixture=candidate.shares.map((p,k)=>active.includes(k)?p*(79-absent.length*validation.invasionShare)/79:absent.includes(k)?validation.invasionShare:p);
  const probe=roundedCandidate(mixture,{...options,removeBelow:0});
  const invasionConfig={...base,mixture:probe.weights,seasons:validation.seasons,seed:validation.invasionSeed};
  await save('docs/scenarios/hybrid-invasion-2026-11-28.json',{modelVersion:VERSION,mode:'mixed',backend:'metal',workers:4,config:invasionConfig});
  const [final,invasion]=await Promise.all([apiExperiment({...base,mixture:candidate.weights}),localExperiment('joint-invasion',invasionConfig)]);
  const legacy=await read(folder+'/legacy-invasion.json');
  const report={modelVersion:VERSION,adaptationVersion:specification.adaptationVersion,learning,active,absent,final:compact(final),jointInvasion:compact(invasion),legacyInvasion:compact(legacy),totalSeasons:learning.rounds.reduce((n,r)=>n+r.seasons,0)+final.seasons+invasion.seasons+legacy.seasons};
  try{
    const prepared=await read(folder+'/prepared-final.json');
    report.preparedFinalReused=prepared.result.hash===report.final.hash;
    if(!report.preparedFinalReused){report.earlierCandidateTest=prepared;report.totalSeasons+=prepared.result.seasons;}
  }catch(e){if(e.code!=='ENOENT')throw e;}
  await save('docs/benchmarks/hybrid-evolution-2026-11-28.json',report);
  console.log(JSON.stringify({complete:true,shares:candidate.shares,final:report.final.required.filter(s=>s.n),invasion:report.jointInvasion.required,totalSeasons:report.totalSeasons}));
}else throw Error('Expected learn, legacy-invasion, probe-hybrid, prepare-final, or validate');
