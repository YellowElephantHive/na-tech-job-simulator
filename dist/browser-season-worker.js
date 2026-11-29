import {simulateSeason} from './engine.js';
import {experimentPlans} from './experiments.js';
let plans,mode;
self.onmessage=({data})=>{
  try{
    if(data.type==='init'){plans=experimentPlans(data.request);mode=data.request.mode??'mixed';return;}
    if(data.type!=='season'||!plans)throw Error('Browser worker has not been initialized');
    const {index,planIndex,seasonIndex}=data,plan=plans[planIndex];
    const season=simulateSeason(plan.config,plan.mix,seasonIndex,mode==='mixed'&&seasonIndex===0);
    self.postMessage({type:'season',index,season});
  }catch(error){self.postMessage({type:'error',message:error.message});}
};
