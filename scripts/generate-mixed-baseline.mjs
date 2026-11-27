import {writeFileSync} from 'node:fs';
import {LARGE_CONFIG} from '../dist/engine.js';
import {runLocal,recommendedWorkers} from '../local/runner.mjs';
const done=await runLocal({config:LARGE_CONFIG,mode:'mixed',backend:process.argv[2]||'cpu',workers:recommendedWorkers});
const {execution,...result}=done.results[0].result;
writeFileSync(new URL('../dist/mixed-visa-baseline.json',import.meta.url),JSON.stringify(result));
console.log(JSON.stringify({version:result.version,population:result.config.population,visaShare:result.config.visaShare,seasons:result.seasons,seconds:execution.seconds,hires:result.avgHires,cohorts:Object.fromEntries(Object.entries(result.cohorts).map(([key,stats])=>[key,{people:stats.reduce((n,s)=>n+s.n,0)/result.seasons,wins:stats.reduce((n,s)=>n+s.wins,0)/result.seasons}]))}));
