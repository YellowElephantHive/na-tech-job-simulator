import {createAccumulator,accumulate,finish} from './engine.js';
import {experimentPlans} from './experiments.js';

export function browserWorkerLimits(cores=globalThis.navigator?.hardwareConcurrency){
  const available=Number.isFinite(cores)?Math.floor(cores):2;
  const maxWorkers=Math.max(1,Math.min(8,available-1));
  return {maxWorkers,recommendedWorkers:Math.min(4,maxWorkers)};
}

// Each worker runs whole, independent seasons. Only this coordinator aggregates,
// in the original season order, so completion order cannot change floating sums.
export class BrowserRunWorker{
  constructor({workers=browserWorkerLimits().recommendedWorkers,WorkerClass=globalThis.Worker}={}){
    if(!Number.isInteger(workers)||workers<1||workers>8)throw Error('Workers must be 1–8');
    this.count=workers;this.WorkerClass=WorkerClass;this.workers=[];this.stopped=false;this.started=false;
  }
  terminate(){
    this.stopped=true;
    for(const worker of this.workers){worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;worker.terminate();}
    this.workers=[];this.waiting?.clear();this.accumulators=null;
  }
  postMessage(request){
    if(this.started||this.stopped)return;
    this.started=true;
    const fail=error=>{if(this.stopped)return;this.terminate();this.onerror?.(error);};
    try{
      const plans=experimentPlans(request),seasons=plans[0].config.seasons,total=seasons*plans.length;
      const threads=Math.min(this.count,total),start=performance.now();
      this.accumulators=plans.map(p=>createAccumulator(p.config,p.mix));this.waiting=new Map();
      const slots=[];let assigned=0,next=0,done=0,lastProgress=0;
      const dispatch=()=>{
        for(const slot of slots){
          // Bounded window: a slow first season cannot retain thousands of later results.
          if(slot.busy||assigned>=total||assigned>=next+threads*2)continue;
          const index=assigned++;slot.busy=true;slot.index=index;
          slot.worker.postMessage({type:'season',index,planIndex:Math.floor(index/seasons),seasonIndex:index%seasons});
        }
      };
      for(let i=0;i<threads;i++){
        const worker=new this.WorkerClass(new URL('./browser-season-worker.js',import.meta.url),{type:'module'});
        this.workers.push(worker);const slot={worker,busy:false,index:null};slots.push(slot);
        worker.onerror=fail;worker.onmessageerror=()=>fail(Error('Unable to receive browser worker results'));
        worker.onmessage=({data})=>{
          if(this.stopped)return;
          try{
            if(data.type==='error')throw Error(data.message);
            if(data.type!=='season'||!slot.busy||data.index!==slot.index)throw Error('Unexpected browser worker result');
            slot.busy=false;this.waiting.set(data.index,data.season);
            while(this.waiting.has(next)){
              accumulate(this.accumulators[Math.floor(next/seasons)],this.waiting.get(next));
              this.waiting.delete(next++);
            }
            done++;
            const now=performance.now(),planIndex=Math.floor(data.index/seasons);
            if(now-lastProgress>150||done===total){
              this.onmessage?.({data:{type:'progress',done,total,label:plans[planIndex].label,scenario:planIndex+1,scenarios:plans.length}});
              lastProgress=now;
            }
            if(this.stopped)return;
            if(done===total){
              const execution={backend:'browser-cpu',workers:threads,seconds:(now-start)/1000,cacheHit:false};
              const results=plans.map((p,j)=>({...p,result:{...finish(this.accumulators[j]),execution}}));
              this.terminate();this.onmessage?.({data:{type:'done',mode:request.mode??'mixed',sweepKey:request.sweepKey,results,execution}});
            }else dispatch();
          }catch(error){fail(error);}
        };
        worker.postMessage({type:'init',request});
      }
      dispatch();
    }catch(error){fail(error);}
  }
}
