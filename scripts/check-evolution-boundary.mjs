import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {runLocal} from '../local/runner.mjs';
const folder='outputs/evolution-2026-11-26';
const base=JSON.parse(await readFile('docs/scenarios/evolution-2026-11-26.json','utf8'));
const request={modelVersion:base.modelVersion,mode:'mixed',backend:'metal',workers:4,config:{...base.config,mixture:[20,0,79,0,0,1,0,0,0,0,0,0]}};
const invasionRequest={...request,config:{...base.config,mixture:[20,1,75,1,1,1,1,0,0,0,0,0],seed:202611264}};
await writeFile('docs/scenarios/evolution-boundary-2026-11-26.json',JSON.stringify({request,invasionRequest},null,2)+'\n');
const summary=r=>{
  const {replay,execution,...raw}=r;
  return {version:r.version,config:r.config,execution,hash:createHash('sha256').update(JSON.stringify(raw)).digest('hex'),avgHC:r.avgHC,avgHires:r.avgHires,fill:r.fill,stats:r.cohorts.required.map(s=>({id:s.id,n:s.n,wins:s.wins,winRate:s.winRate,ci:s.ci}))};
};
const apiRun=async()=>{
  const response=await fetch('http://127.0.0.1:4180/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
  if(!response.ok)throw Error(await response.text());
  let buffer='',done=null,last=-1;const decoder=new TextDecoder();
  for await(const chunk of response.body){
    buffer+=decoder.decode(chunk,{stream:true});let newline;
    while((newline=buffer.indexOf('\n'))>=0){
      const line=buffer.slice(0,newline);buffer=buffer.slice(newline+1);if(!line.trim())continue;
      const m=JSON.parse(line);if(m.type==='error')throw Error(m.message);
      if(m.type==='progress'&&Math.floor(m.done/200)!==last){last=Math.floor(m.done/200);console.log(`Boundary verification ${m.done}/${m.total}`);}
      if(m.type==='done')done=m;
    }
  }
  if(!done)throw Error('Missing boundary result');return done.results[0].result;
};
const [boundary,invaded]=await Promise.all([apiRun(),runLocal(invasionRequest).then(done=>done.results[0].result)]);
assert.deepEqual(boundary.config,request.config);assert.deepEqual(invaded.config,invasionRequest.config);
for(const r of [boundary,invaded]){
  assert.equal(r.stats[0].n/r.seasons,2400);assert.equal(r.stats[5].n/r.seasons,120);
  assert.equal(r.stats.reduce((n,s)=>n+s.n,0),12000*r.seasons);
}
await writeFile(folder+'/boundary.json',JSON.stringify(boundary));
await writeFile(folder+'/boundary-invasion.json',JSON.stringify(invaded));
const path='docs/benchmarks/evolution-2026-11-26.json',report=JSON.parse(await readFile(path,'utf8'));
report.boundary=summary(boundary);report.probes.boundaryInvasion=summary(invaded);
await writeFile(path,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({boundary:report.boundary.stats.filter(s=>s.n),invasion:report.probes.boundaryInvasion.stats.filter(s=>s.n)}));
