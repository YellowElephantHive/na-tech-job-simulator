import {parentPort,workerData} from 'node:worker_threads';
import {simulateSeason} from '../dist/engine.js';
let randomFactory,metal;
if(workerData.backend==='metal'){
  metal=await import('./metal-random.mjs');
  randomFactory=seed=>metal.metalRandom(seed,workerData.blockSize||1048576);
}
parentPort.on('message',({planIndex,seasonIndex,trace})=>{
  try{
    const plan=workerData.plans[planIndex],before=metal?.metalInfo();
    const season=simulateSeason(plan.config,plan.mix,seasonIndex,trace,randomFactory);
    const after=metal?.metalInfo(),gpu=after?Object.fromEntries(['dispatches','numbers','gpuSeconds','wallSeconds'].map(k=>[k,after[k]-before[k]])):null;
    parentPort.postMessage({planIndex,seasonIndex,season,gpu,device:after?.device});
  }catch(e){parentPort.postMessage({error:e.message});}
});
