import {writeFileSync} from 'node:fs';
import {runBatch,LARGE_CONFIG} from '../dist/engine.js';
const start=Date.now(),result=runBatch(LARGE_CONFIG);
writeFileSync('dist/mixed-visa-baseline.json',JSON.stringify(result));
console.log(JSON.stringify({population:result.config.population,strategies:result.stats.filter(s=>s.n).length,seasons:result.seasons,seconds:(Date.now()-start)/1000,fill:result.fill}));
