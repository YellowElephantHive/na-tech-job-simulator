import {readFile,writeFile,mkdir,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {VERSION,LARGE_CONFIG,STRATEGIES,validateConfig} from '../dist/engine.js';
import {runLocal} from '../local/runner.mjs';

const folder='outputs/referral-capacity-2026-11-28';await mkdir(folder,{recursive:true});
const hash=x=>createHash('sha256').update(typeof x==='string'?x:JSON.stringify(x)).digest('hex');
const engineSHA=hash(await readFile('dist/engine.js','utf8'));
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const save=async(p,x)=>{await writeFile(p+'.tmp',JSON.stringify(x)+'\n');await rename(p+'.tmp',p);};
const old=(await read('docs/scenarios/hybrid-candidate-2026-11-28.json')).config;
const base=validateConfig({...old,referralMode:1,referralShare:.25});
const probe=(await read('docs/scenarios/hybrid-invasion-2026-11-28.json')).config.mixture;
const verify=r=>{
  assert.equal(r.version,VERSION);
  for(const [key,v] of Object.entries(old))if(!['mixture','seasons','seed'].includes(key))assert.deepEqual(r.config[key],v,key);
  assert.equal(r.stats.reduce((n,s)=>n+s.n,0),12000*r.seasons);assert.equal(r.cohorts.required.reduce((n,s)=>n+s.n,0),1200*r.seasons);
  assert.equal(r.stats[0].n/r.seasons,2400);assert.equal(r.stats[5].n/r.seasons,120);
  for(const s of r.stats)assert.ok(s.referralSeen<=s.referralProcessed&&s.referralProcessed<=s.referrals);
  for(const row of r.replay.reviewAudit){const [,j,c,cap,n,rn,pn]=row;assert.equal(c,r.replay.firms[j].review);assert.ok(rn<=cap&&rn<=n&&rn+pn<=c);}
};
async function run(name,config){
  config=validateConfig(config);const path=`${folder}/${name}.json`;
  try{const cached=await read(path);assert.equal(cached.engineSHA,engineSHA);assert.deepEqual(cached.result.config,config);verify(cached.result);return cached.result;}catch(e){if(e.code!=='ENOENT')throw e;}
  let last=-1;const done=await runLocal({config,mode:'mixed',backend:'metal',workers:4},{onProgress:p=>{if(Math.floor(p.done/100)!==last){last=Math.floor(p.done/100);console.log(`${name}: ${p.done}/${p.total}`);}}});
  const result=done.results[0].result;verify(result);await save(path,{engineSHA,result});
  console.log(JSON.stringify({name,required:result.cohorts.required.filter(s=>s.n).map(s=>[STRATEGIES[s.id].short,+(s.winRate*100).toFixed(3),+(s.ci*100).toFixed(3)])}));return result;
}
function compact(r){
  const {replay,execution,...raw}=r;
  return {version:r.version,config:r.config,seasons:r.seasons,hash:hash(raw),execution,avgHC:r.avgHC,avgHires:r.avgHires,fill:r.fill,
    referrals:r.stats.reduce((n,s)=>n+(s.referrals||0),0),referralProcessed:r.stats.reduce((n,s)=>n+(s.referralProcessed||0),0),
    required:r.cohorts.required.map(s=>({id:s.id,name:STRATEGIES[s.id].name,n:s.n,wins:s.wins,winRate:s.winRate,ci:s.ci,referrals:s.referrals,referralProcessed:s.referralProcessed,medianWeek:s.medianWeek}))};
}
const stage=process.argv[2];
if(stage==='probe')await run('cap25-probe',{...base,mixture:probe,seasons:1000,seed:202611281});
else if(stage==='sweep')for(const p of [.1,.5])await run(`cap${p*100}-probe`,{...base,mixture:probe,referralShare:p,seasons:300,seed:202611281});
else if(stage==='baseline'){
  const done=await runLocal({config:LARGE_CONFIG,mode:'mixed',backend:'metal',workers:4});
  await save('dist/capped-baseline.json',done.results[0].result);console.log('New-model baseline saved');
}else if(stage==='boundary'){
  const request={modelVersion:VERSION,mode:'mixed',backend:'metal',workers:4,config:base};
  await writeFile('docs/scenarios/referral-boundary-2026-11-28.json',JSON.stringify(request,null,2)+'\n');
  const response=await fetch('http://127.0.0.1:4180/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
  if(!response.ok)throw Error(await response.text());
  const decoder=new TextDecoder();let buffer='',result=null,last=-1;
  for await(const chunk of response.body){buffer+=decoder.decode(chunk,{stream:true});let end;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line.trim())continue;const m=JSON.parse(line);if(m.type==='error')throw Error(m.message);if(m.type==='progress'&&Math.floor(m.done/100)!==last){last=Math.floor(m.done/100);console.log(`boundary: ${m.done}/${m.total}`);}if(m.type==='done')result=m.results[0].result;}}
  assert.ok(result);verify(result);await save(folder+'/boundary.json',{engineSHA,result});console.log(JSON.stringify({boundary:compact(result)}));
}else if(stage==='report'){
  const legacy=(await read('docs/benchmarks/hybrid-evolution-2026-11-28.json')).jointInvasion;
  const policies=[{policy:'legacy',...legacy},...await Promise.all([10,25,50].map(async n=>({policy:`cap${n}`,engineSHA,...compact((await read(`${folder}/cap${n}-probe.json`)).result)})))];
  const boundary=compact((await read(folder+'/boundary.json')).result);
  const report={modelVersion:VERSION,engineSHA,cohort:'required',fixedShares:{0:20,5:1},probeShares:{9:70,otherFree:1},policies,boundary,newExperimentSeasons:2600,legacyReusedSeasons:1000};
  await writeFile('docs/benchmarks/referral-capacity-2026-11-28.json',JSON.stringify(report,null,2)+'\n');
  const study={version:VERSION,config:policies.find(p=>p.policy==='cap25').config,policies:policies.map(p=>({label:p.policy==='legacy'?'舊版無上限':p.policy.slice(3)+'%',seasons:p.seasons,hybrid:p.required.find(s=>s.id===9),challenger:p.required.filter(s=>s.n&&![0,5,9].includes(s.id)).sort((a,b)=>b.winRate-a.winRate)[0]}))};
  await writeFile('dist/referral-study.json',JSON.stringify(study,null,2)+'\n');
  console.log(JSON.stringify({policies:policies.map(r=>({policy:r.policy,top:r.required.filter(s=>s.n).sort((a,b)=>b.winRate-a.winRate).slice(0,3)})),boundary:boundary.required.filter(s=>s.n)}));
}else throw Error('Expected probe, sweep, baseline, boundary, or report');
