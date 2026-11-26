import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {writeFileSync,mkdirSync,readFileSync,existsSync} from 'node:fs';
import {VERSION,DEFAULT_CONFIG,EXPERIMENTS,SWEEPS,runBatch} from '../dist/engine.js';
if(!isMainThread){
  const {plan,index}=workerData;const result=runBatch(plan.config,plan.mix);delete result.replay;
  parentPort.postMessage({index,value:{...plan,result}});
}else{
  const plans=[...EXPERIMENTS.slice(1).map(e=>({...e,type:'ecology',config:DEFAULT_CONFIG})),...Object.entries(SWEEPS).flatMap(([key,s])=>s.values.map(value=>({id:`${key}-${value}`,type:'sweep',key,value,label:typeof value==='boolean'?(value?'需要簽證':'不需簽證'):`${Math.round(value*100)}%`,mix:EXPERIMENTS[0].mix,config:{...DEFAULT_CONFIG,[key]:value}})))];
  mkdirSync('outputs/presets',{recursive:true});const results=Array(plans.length);let next=0,done=0;const start=Date.now();
  async function lane(){while(next<plans.length){const index=next++,plan=plans[index],path=`outputs/presets/${plan.id}.json`;if(existsSync(path)){const cached=JSON.parse(readFileSync(path,'utf8'));if(cached.result.version===VERSION&&JSON.stringify(cached.config)===JSON.stringify(plan.config)){results[index]=cached;done++;continue;}}
    await new Promise((resolve,reject)=>{const worker=new Worker(new URL(import.meta.url),{workerData:{plan,index}});worker.on('message',({value})=>{results[index]=value;writeFileSync(path,JSON.stringify(value));done++;console.log(`${done}/${plans.length} ${plan.id} ${(Date.now()-start)/1000}s`);resolve();});worker.on('error',reject);worker.on('exit',code=>{if(code)reject(Error(`worker exited ${code}`));});});}}
  await Promise.all(Array.from({length:4},lane));
  const out={version:VERSION,config:DEFAULT_CONFIG,ecology:results.filter(p=>p.type==='ecology'),sweeps:Object.fromEntries(Object.keys(SWEEPS).map(key=>[key,{key,config:DEFAULT_CONFIG,results:results.filter(p=>p.key===key)}]))};
  writeFileSync('dist/presets.json',JSON.stringify(out));console.log(`Saved ${plans.length*DEFAULT_CONFIG.seasons} seasons to dist/presets.json`);
}
