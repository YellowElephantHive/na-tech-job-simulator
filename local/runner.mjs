import {Worker} from 'node:worker_threads';
import {availableParallelism} from 'node:os';
import {createAccumulator,accumulate,finish} from '../dist/engine.js';
import {experimentPlans} from '../dist/experiments.js';
export const maxWorkers=Math.min(8,availableParallelism());
export const recommendedWorkers=Math.min(4,maxWorkers);
export async function runLocal(request,{onProgress=()=>{},signal}={}){
  request={mode:'mixed',sweepKey:'aiReduction',...request};
  const plans=experimentPlans(request),seasons=plans[0].config.seasons,total=seasons*plans.length;
  const backend=request.backend||'cpu',count=request.workers??recommendedWorkers;
  if(!['cpu','metal'].includes(backend))throw Error('Unknown backend');
  if(!Number.isInteger(count)||count<1||count>maxWorkers)throw Error(`Workers must be 1–${maxWorkers}`);
  if(signal?.aborted)throw Error('Cancelled');
  const accumulators=plans.map(p=>createAccumulator(p.config,p.mix)),waiting=plans.map(()=>new Map()),next=plans.map(()=>0);
  const gpu={dispatches:0,numbers:0,gpuSeconds:0,wallSeconds:0};let device=null;
  const start=performance.now(),threads=Math.min(count,total);
  return new Promise((resolve,reject)=>{
    const workers=[];let assigned=0,done=0,settled=false,lastProgress=0;
    const cleanup=()=>{signal?.removeEventListener('abort',abort);for(const w of workers)w.terminate();};
    const fail=e=>{if(settled)return;settled=true;cleanup();reject(e);};
    const abort=()=>fail(Error('Cancelled'));signal?.addEventListener('abort',abort,{once:true});
    const dispatch=w=>{if(assigned>=total)return;const index=assigned++,planIndex=Math.floor(index/seasons),seasonIndex=index%seasons;w.postMessage({planIndex,seasonIndex,trace:request.mode==='mixed'&&seasonIndex===0});};
    try{
      for(let i=0;i<threads;i++){
        const w=new Worker(new URL('./season-worker.mjs',import.meta.url),{execArgv:[],workerData:{plans,backend,blockSize:request.blockSize}});workers.push(w);
        w.on('error',fail);w.on('exit',code=>{if(!settled)fail(Error(`Worker exited before completion (${code})`));});
        w.on('message',message=>{
          if(settled)return;
          if(message.error){fail(Error(message.error));return;}
          try{
            const {planIndex:p,seasonIndex,season}=message;waiting[p].set(seasonIndex,season);
            // Aggregate in seed order, independent of thread completion order.
            while(waiting[p].has(next[p])){accumulate(accumulators[p],waiting[p].get(next[p]));waiting[p].delete(next[p]++);}
            if(message.gpu){for(const k of Object.keys(gpu))gpu[k]+=message.gpu[k];device=message.device;}
            done++;const now=performance.now();
            if(now-lastProgress>120||done===total){onProgress({type:'progress',done,total,label:plans[p].label});lastProgress=now;}
            if(settled)return;
            if(done===total){
              const execution={backend,device,workers:threads,seconds:(performance.now()-start)/1000,cacheHit:false,...(backend==='metal'?{gpu}:{})};
              const results=plans.map((p,j)=>({...p,result:{...finish(accumulators[j]),execution}}));
              settled=true;cleanup();resolve({type:'done',mode:request.mode,sweepKey:request.sweepKey,results,execution});
            }else dispatch(w);
          }catch(e){fail(e);}
        });dispatch(w);
      }
    }catch(e){fail(e);}
  });
}
