import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {VERSION,STRATEGIES} from '../dist/engine.js';
const input=process.argv[2]||'docs/scenarios/user-market-2026-11-26.json';
const request=JSON.parse(await readFile(input,'utf8'));if(request.modelVersion&&request.modelVersion!==VERSION)throw Error('Historical model version: use its Git revision or explicitly prepare a current-model scenario.');request.modelVersion=VERSION;
const response=await fetch('http://127.0.0.1:4180/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
if(!response.ok)throw Error(await response.text());
const decoder=new TextDecoder();let pending='',last=-1,completed=false;
for await(const chunk of response.body){
  pending+=decoder.decode(chunk,{stream:true});let newline;
  while((newline=pending.indexOf('\n'))>=0){
    const line=pending.slice(0,newline);pending=pending.slice(newline+1);if(!line.trim())continue;
    const message=JSON.parse(line);
    if(message.type==='error')throw Error(message.message);
    if(message.type==='progress'&&Math.floor(message.done/100)!==last){last=Math.floor(message.done/100);console.log(`${message.done}/${message.total} seasons`);}
    if(message.type==='done'){
      completed=true;await mkdir('outputs',{recursive:true});
      await writeFile('outputs/current-timed-run.json',JSON.stringify(message));
      const r=message.results[0].result,{replay,execution,...totals}=r;
      const report={version:r.version,config:r.config,execution:r.execution,aggregateSHA256:createHash('sha256').update(JSON.stringify(totals)).digest('hex'),avgHires:r.avgHires,fill:r.fill,cohorts:Object.fromEntries(Object.entries(r.cohorts).map(([key,stats])=>[key,stats.filter(s=>s.n).map(s=>({strategy:STRATEGIES[s.id].name,peoplePerSeason:s.n/r.seasons,winRate:s.winRate,ci:s.ci,medianWeek:s.medianWeek,meanWeek:s.meanWeek,meanResponseWeeks:s.meanResponseWeeks,meanApplicationWeeks:s.meanApplicationWeeks,pendingPerSeason:s.pendingAtEnd/r.seasons,atsRate:s.atsRate,conversion:s.conversion,weekly:s.weekly}))]))};
      await writeFile('outputs/current-timed-summary.json',JSON.stringify(report,null,2)+'\n');
      console.log(JSON.stringify({version:r.version,weeks:r.config.weeks,seconds:r.execution.seconds,cacheHit:r.execution.cacheHit,hires:r.avgHires,required:report.cohorts.required.map(({strategy,winRate,medianWeek})=>({strategy,winRate,medianWeek}))}));
    }
  }
}
if(!completed)throw Error('Connection ended without completed results');
