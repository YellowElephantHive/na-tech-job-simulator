import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {runLocal} from '../local/runner.mjs';
import {VERSION,STRATEGIES} from '../dist/engine.js';
import {FREE_STRATEGIES,roundedCandidate} from '../experiments/evolution.mjs';
const folder='outputs/evolution-2026-11-26';
let learning;
while(!learning){try{learning=JSON.parse(await readFile(folder+'/learning-result.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;await new Promise(r=>setTimeout(r,5000));}}
assert.equal(learning.version,VERSION);
assert.ok(learning.status.stable,'Numerical stopping rule not met; extend or inspect the trajectory before validation');
const base=learning.specification.config,options=learning.specification.validation;
const candidate=learning.candidate,active=FREE_STRATEGIES.filter(k=>candidate.weights[k]>0),absent=FREE_STRATEGIES.filter(k=>!candidate.weights[k]);
const summarize=r=>{
  const {replay,execution,...raw}=r;
  return {version:r.version,config:r.config,execution,hash:createHash('sha256').update(JSON.stringify(raw)).digest('hex'),avgHC:r.avgHC,avgHires:r.avgHires,fill:r.fill,stats:r.cohorts.required.map(s=>({id:s.id,name:STRATEGIES[s.id].name,n:s.n,wins:s.wins,people:s.n/r.seasons,winRate:s.winRate,ci:s.ci,medianWeek:s.medianWeek})),all:r.stats.map(s=>({id:s.id,n:s.n,wins:s.wins,winRate:s.winRate}))};
};
const heldOut=async(name,shares,seasons,seed)=>{
  const done=await runLocal({mode:'mixed',backend:'metal',workers:8,config:{...base,mixture:roundedCandidate(shares,{removeBelow:0}).weights,seasons,seed}});
  const r=done.results[0].result;await writeFile(folder+'/'+name+'.json',JSON.stringify(r));
  console.log(JSON.stringify({validation:name,seasons,shares:r.config.mixture.slice(0,7).map(v=>v/10),rates:r.cohorts.required.slice(0,7).map(s=>s.winRate==null?null:+(s.winRate*100).toFixed(3)),seconds:r.execution.seconds}));return summarize(r);
};
// Hold out distinct seeds; rare strategies are deliberately reintroduced to test extinction.
const probes={};
if(absent.length){
  const mix=candidate.shares.map((p,k)=>active.includes(k)?p*(79-absent.length*options.invasionShare)/79:absent.includes(k)?options.invasionShare:p);
  probes.invasion=await heldOut('invasion',mix,400,options.independentSeed);
}
if(active.length>=2){
  const leaders=[...active].sort((a,b)=>candidate.shares[b]-candidate.shares[a]).slice(0,2);
  for(const direction of [-1,1]){
    const mix=[...candidate.shares],shift=Math.min(5,mix[leaders[0]]/2,mix[leaders[1]]/2);
    mix[leaders[0]]+=direction*shift;mix[leaders[1]]-=direction*shift;
    probes[direction<0?'lower':'higher']=await heldOut(direction<0?'perturb-lower':'perturb-higher',mix,200,options.independentSeed+100+direction);
  }
  probes.perturbedStrategies=leaders;
}
const request={modelVersion:VERSION,mode:'mixed',backend:'metal',workers:4,config:{...base,mixture:candidate.weights,seasons:options.seasons,seed:options.seed}};
await writeFile('docs/scenarios/evolution-candidate-2026-11-26.json',JSON.stringify(request,null,2)+'\n');
const response=await fetch('http://127.0.0.1:4180/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
if(!response.ok)throw Error(await response.text());
let buffer='',done=null,last=-1;const decoder=new TextDecoder();
for await(const chunk of response.body){buffer+=decoder.decode(chunk,{stream:true});let newline;while((newline=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,newline);buffer=buffer.slice(newline+1);if(!line.trim())continue;const m=JSON.parse(line);if(m.type==='error')throw Error(m.message);if(m.type==='progress'&&Math.floor(m.done/200)!==last){last=Math.floor(m.done/200);console.log(`Final verification ${m.done}/${m.total}`);}if(m.type==='done')done=m;}}
if(!done)throw Error('No complete final result');
const final=done.results[0].result;
for(const [key,value] of Object.entries(base))if(!['mixture'].includes(key))assert.deepEqual(final.config[key],value,key);
assert.equal(final.replay.frames.length,27);assert.ok(final.replay.frames.every(f=>f.agents.length===12000));
assert.equal(final.stats[0].n/final.seasons,2400);assert.equal(final.stats[5].n/final.seasons,120);
await writeFile(folder+'/final.json',JSON.stringify(final));
const report={adaptationVersion:learning.specification.adaptationVersion,modelVersion:VERSION,learning,active,absent,probes,final:summarize(final)};
await writeFile('docs/benchmarks/evolution-2026-11-26.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({complete:true,active,absent,shares:candidate.shares,learningConvergence:learning.status,final:report.final.stats.filter(s=>s.n),seconds:final.execution.seconds}));
