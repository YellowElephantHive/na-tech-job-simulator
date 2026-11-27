import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LARGE_CONFIG} from '../dist/engine.js';
import {runLocal} from '../local/runner.mjs';
import {metalInfo} from '../local/metal-random.mjs';
const seasons=Number(process.argv[2]||20),repeats=Number(process.argv[3]||2);
const variants=[['cpu',1],['metal',4],['metal',1],['cpu',4]],runs=[];let reference;
for(let repeat=0;repeat<repeats;repeat++){
  for(const [backend,workers] of repeat%2?[...variants].reverse():variants){
    const result=await runLocal({config:{...LARGE_CONFIG,seasons},mode:'mixed',backend,workers});
    const {execution,...model}=result.results[0].result,digest=createHash('sha256').update(JSON.stringify(model)).digest('hex');
    if(reference&&reference!==digest)throw Error('Benchmark outputs differ');reference??=digest;
    const row={repeat,backend,workers,seconds:execution.seconds,hires:model.avgHires,digest,...(execution.gpu?{gpu:execution.gpu}:{})};runs.push(row);console.log(JSON.stringify(row));
  }
}
const summaries=variants.map(([backend,workers])=>{const values=runs.filter(r=>r.backend===backend&&r.workers===workers).map(r=>r.seconds);return {backend,workers,meanSeconds:values.reduce((a,b)=>a+b)/values.length};});
const baseline=summaries.find(r=>r.backend==='cpu'&&r.workers===1).meanSeconds;
const report={createdAt:new Date().toISOString(),device:metalInfo().device,population:LARGE_CONFIG.population,seasons,repeats,identical:true,runs,summary:summaries.map(r=>({...r,speedup:baseline/r.meanSeconds}))};
mkdirSync('outputs',{recursive:true});writeFileSync('outputs/local-benchmark.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report.summary,null,2));
