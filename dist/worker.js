import {validateConfig,configuredMix,createAccumulator,simulateSeason,accumulate,finish,EXPERIMENTS,SWEEPS} from './engine.js';
self.onmessage=({data})=>{
  try {
    const {config,mode,sweepKey}=data,c=validateConfig(config),mix=configuredMix(c);
    const plans=mode==='ecology'?EXPERIMENTS.slice(1).map(e=>({id:e.id,label:e.label,mix:e.mix,config:c})):mode==='sweep'?SWEEPS[sweepKey].values.map(v=>({id:String(v),value:v,label:typeof v==='boolean'?(v?'需要簽證':'不需簽證'):`${Math.round(v*100)}%`,mix,config:{...c,[sweepKey]:v}})):[{id:'mixed',label:`${c.strategyCount} 策略混合`,mix,config:c}];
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
