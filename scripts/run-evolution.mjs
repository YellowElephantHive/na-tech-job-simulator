import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {runLocal} from '../local/runner.mjs';
import {VERSION,validateConfig} from '../dist/engine.js';
import {replicatorStep,convergence,meanShares,roundedCandidate} from '../experiments/evolution.mjs';
const folder='outputs/evolution-2026-11-26';await mkdir(folder,{recursive:true});
const specification=JSON.parse(await readFile('docs/scenarios/evolution-2026-11-26.json','utf8'));
const base=validateConfig(specification.config),options=specification.evolution;
const path=folder+'/trajectory.json';let history=[];
try{const saved=JSON.parse(await readFile(path,'utf8'));if(JSON.stringify(saved.specification)!==JSON.stringify(specification))throw Error('Existing trajectory settings differ');history=saved.rounds;}catch(e){if(e.code!=='ENOENT')throw e;}
let shares=history.length?history.at(-1).nextShares:base.mixture;
const stoppingRuleMet=history.length>=options.minRounds&&convergence(history,options).stable;
for(let round=history.length;!stoppingRuleMet&&round<options.maxRounds;round++){
  const config={...base,mixture:shares,seasons:options.seasonsPerRound,seed:(base.seed+Math.imul(round+1,104729))>>>0};
  const done=await runLocal({config,mode:'mixed',backend:'metal',workers:options.workers});
  const r=done.results[0].result,stats=options.cohort==='all'?r.stats:r.cohorts[options.cohort];
  const selectionPower=(options.phases||[{startRound:0,selectionPower:1}]).filter(p=>round>=p.startRound).at(-1).selectionPower;
  const rates=stats.map(s=>s.winRate??0),nextShares=replicatorStep(shares,rates,{...options,selectionPower});
  const {replay,execution,...data}=r;
  const record={round,selectionPower,shares:[...shares],rates,ci:stats.map(s=>s.ci),people:stats.map(s=>s.n/r.seasons),nextShares,seed:config.seed,seasons:r.seasons,seconds:execution.seconds,avgHires:r.avgHires,hash:createHash('sha256').update(JSON.stringify(data)).digest('hex')};
  history.push(record);shares=nextShares;
  const status=convergence(history,options);
  await writeFile(folder+`/round-${String(round).padStart(3,'0')}.json`,JSON.stringify(data));
  await writeFile(path,JSON.stringify({version:VERSION,specification,rounds:history,status},null,2)+'\n');
  console.log(JSON.stringify({round:round+1,selectionPower,shares:record.shares.slice(0,7).map(v=>+v.toFixed(2)),rates:rates.slice(0,7).map(v=>+(v*100).toFixed(2)),drift:status.drift,gap:status.gap,seconds:execution.seconds}));
  if(round+1>=options.minRounds&&status.stable)break;
}
const status=convergence(history,options),candidate=roundedCandidate(meanShares(history.slice(-options.window)));
const result={version:VERSION,specification,rounds:history,status,candidate};
await writeFile(folder+'/learning-result.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({finished:true,rounds:history.length,status,candidate}));
