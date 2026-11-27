import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {runLocal} from '../local/runner.mjs';
import {VERSION,validateConfig} from '../dist/engine.js';

// Extra independent sample where the initial 200-season direction was ambiguous.
const folder='outputs/evolution-2026-11-26';
const spec=JSON.parse(await readFile('docs/scenarios/evolution-2026-11-26.json','utf8'));
const invasion=process.argv.includes('--refined-invasion');
const name=invasion?'refined-invasion':'perturb-higher-confirmation';
const request={modelVersion:VERSION,mode:'mixed',backend:'metal',workers:4,config:validateConfig({...spec.config,mixture:invasion?[20,4,72,1,1,1,1,0,0,0,0,0]:[20,6,73,0,0,1,0,0,0,0,0,0],seasons:invasion?400:1000,seed:invasion?202611263:202611262})};
await writeFile(`docs/scenarios/evolution-${invasion?'refined-invasion':'confirmation'}-2026-11-26.json`,JSON.stringify(request,null,2)+'\n');
let r;
try{
  r=JSON.parse(await readFile(folder+'/'+name+'.json','utf8'));
  assert.equal(r.version,VERSION);assert.deepEqual(r.config,request.config);
}catch(e){
  if(e.code!=='ENOENT')throw e;
  r=(await runLocal(request)).results[0].result;
  await writeFile(folder+'/'+name+'.json',JSON.stringify(r));
}
const {replay,execution,...raw}=r;
const report=JSON.parse(await readFile('docs/benchmarks/evolution-2026-11-26.json','utf8'));
const key=invasion?'refinedInvasion':'higherConfirmation';
report.probes[key]={version:r.version,config:r.config,execution,hash:createHash('sha256').update(JSON.stringify(raw)).digest('hex'),stats:r.cohorts.required.map(s=>({id:s.id,n:s.n,wins:s.wins,winRate:s.winRate,ci:s.ci}))};
await writeFile('docs/benchmarks/evolution-2026-11-26.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report.probes[key]));
