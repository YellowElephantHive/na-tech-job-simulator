import {runBatch,DEFAULT_CONFIG,STRATEGIES} from '../dist/engine.js';
const seasons=Number(process.argv[2]||10);const start=performance.now();const result=runBatch({...DEFAULT_CONFIG,seasons});
console.log(JSON.stringify({seasons,ms:Math.round(performance.now()-start),fill:result.fill,hires:result.avgHires,stats:result.stats.map((s,k)=>({name:STRATEGIES[k].name,win:s.winRate,ats:s.atsRate,conversion:s.conversion,week:s.medianWeek}))},null,2));
