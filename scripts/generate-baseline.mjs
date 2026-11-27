import {writeFileSync} from 'node:fs';
import {runBatch,DEFAULT_CONFIG} from '../dist/engine.js';
const start=Date.now();
const result=runBatch(DEFAULT_CONFIG);
writeFileSync('dist/classic-mixed-visa-baseline.json',JSON.stringify(result));
console.log(JSON.stringify({seasons:result.seasons,seconds:(Date.now()-start)/1000,fill:result.fill}));
