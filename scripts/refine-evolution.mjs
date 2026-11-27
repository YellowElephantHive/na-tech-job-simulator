import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {roundedCandidate} from '../experiments/evolution.mjs';

// Locate equal fitness using the two 1,000-season measurements, then verify it.
const folder='outputs/evolution-2026-11-26';
const path='docs/benchmarks/evolution-2026-11-26.json';
const report=JSON.parse(await readFile(path,'utf8'));
assert.ok(!report.refinement,'Refinement already recorded');
const a=report.final,b=report.probes.higherConfirmation;
const xA=11,xB=6;
const difference=r=>r.stats[1].winRate-r.stats[2].winRate;
const dA=difference(a),dB=difference(b);
assert.ok(Math.abs(dB-dA)>1e-8);
const estimated=xB-dB*(xB-xA)/(dB-dA);
assert.ok(estimated>0&&estimated<79,'Equal-payoff estimate is outside the free population');
const candidate=roundedCandidate([20,estimated,79-estimated,0,0,1,0,0,0,0,0,0],{removeBelow:0});
const request={modelVersion:report.modelVersion,mode:'mixed',backend:'metal',workers:4,config:{...report.learning.specification.config,mixture:candidate.weights}};
await writeFile('docs/scenarios/evolution-refined-2026-11-26.json',JSON.stringify(request,null,2)+'\n');
console.log(JSON.stringify({estimated,candidate,previousDifferences:[dA,dB]}));
const response=await fetch('http://127.0.0.1:4180/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
if(!response.ok)throw Error(await response.text());
let buffer='',done=null,last=-1;const decoder=new TextDecoder();
for await(const chunk of response.body){
  buffer+=decoder.decode(chunk,{stream:true});let newline;
  while((newline=buffer.indexOf('\n'))>=0){
    const line=buffer.slice(0,newline);buffer=buffer.slice(newline+1);if(!line.trim())continue;
    const m=JSON.parse(line);if(m.type==='error')throw Error(m.message);
    if(m.type==='progress'&&Math.floor(m.done/200)!==last){last=Math.floor(m.done/200);console.log(`Refined verification ${m.done}/${m.total}`);}
    if(m.type==='done')done=m;
  }
}
if(!done)throw Error('Missing completed refinement');
const r=done.results[0].result;
assert.deepEqual(r.config,request.config);
assert.equal(r.stats[0].n/r.seasons,2400);assert.equal(r.stats[5].n/r.seasons,120);
assert.equal(r.replay.frames.length,27);assert.ok(r.replay.frames.every(f=>f.agents.length===12000));
await copyFile(folder+'/final.json',folder+'/initial-candidate.json');
await writeFile(folder+'/final.json',JSON.stringify(r));
const {replay,execution,...raw}=r;
report.probes.initialCandidate=report.final;
report.refinement={method:'One secant estimate from two 1000-season fitness differences, then a fresh run at the estimated composition',sourceShares:[xA,xB],sourceDifferences:[dA,dB],estimatedGrinderShare:estimated,candidate};
report.final={version:r.version,config:r.config,execution,hash:createHash('sha256').update(JSON.stringify(raw)).digest('hex'),avgHC:r.avgHC,avgHires:r.avgHires,fill:r.fill,stats:r.cohorts.required.map(s=>({id:s.id,n:s.n,wins:s.wins,people:s.n/r.seasons,winRate:s.winRate,ci:s.ci,medianWeek:s.medianWeek})),all:r.stats.map(s=>({id:s.id,n:s.n,wins:s.wins,winRate:s.winRate}))};
await writeFile(path,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({candidate,stats:report.final.stats.filter(s=>s.n),seconds:execution.seconds}));
