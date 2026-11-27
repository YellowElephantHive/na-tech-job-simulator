import {validateConfig,createAccumulator,simulateSeason,accumulate,finish} from './engine.js';
import {experimentPlans} from './experiments.js';
self.onmessage=({data})=>{
  try {
    const {config,mode,sweepKey}=data,c=validateConfig(config),plans=experimentPlans(data);
    const results=[];let done=0,total=c.seasons*plans.length,last=0;
    for(const plan of plans){
      const acc=createAccumulator(plan.config,plan.mix);
      for(let t=0;t<c.seasons;t++){
        accumulate(acc,simulateSeason(plan.config,plan.mix,t,t===0&&mode==='mixed'));done++;
        const now=performance.now();if(now-last>150||done===total){postMessage({type:'progress',done,total,label:plan.label});last=now;}
      }
      results.push({...plan,result:finish(acc)});
    }
    postMessage({type:'done',mode,sweepKey,results});
  }catch(e){postMessage({type:'error',message:e.message});}
};
