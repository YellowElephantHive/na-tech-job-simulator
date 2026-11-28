import {validateConfig,configuredMix,EXPERIMENTS,SWEEPS} from './engine.js';
export function experimentPlans({config,mode='mixed',sweepKey='aiReduction'}){
  const c=validateConfig(config),mix=configuredMix(c);
  if(!['mixed','ecology','sweep'].includes(mode))throw Error('未知實驗模式');
  if(mode==='ecology')return EXPERIMENTS.slice(1).map(e=>({id:e.id,label:e.label,mix:e.mix,config:c}));
  if(mode==='sweep'){
    if(!Object.hasOwn(SWEEPS,sweepKey))throw Error('未知掃描參數');
    return SWEEPS[sweepKey].values.map(v=>({id:String(v),value:v,label:typeof v==='boolean'?(v?'需要簽證':'不需簽證'):`${Math.round(v*100)}%`,mix,config:sweepKey==='visa'?{...c,visaShare:v?1:0}:sweepKey==='referralShare'?{...c,referralMode:1,referralShare:v}:{...c,[sweepKey]:v}}));
  }
  return [{id:'mixed',label:`${c.strategyCount} 策略混合`,mix,config:c}];
}
