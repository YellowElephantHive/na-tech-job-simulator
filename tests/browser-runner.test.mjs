import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {BrowserRunWorker,browserWorkerLimits} from '../dist/browser-runner.js';
import {DEFAULT_CONFIG,LARGE_CONFIG,runBatch} from '../dist/engine.js';
import {experimentPlans} from '../dist/experiments.js';

class NodeWebWorker{
  constructor(url){
    this.thread=new Worker(new URL('./browser/node-worker-bridge.mjs',import.meta.url),{workerData:{url:String(url)}});
    this.thread.on('message',data=>this.onmessage?.({data}));
    this.thread.on('error',error=>this.onerror?.(error));
  }
  postMessage(data){this.thread.postMessage(data);}
  terminate(){return this.thread.terminate();}
}
function run(worker,request,onProgress=()=>{}){
  return new Promise((resolve,reject)=>{
    worker.onerror=reject;worker.onmessage=({data})=>{
      if(data.type==='done')resolve(data);
      else if(data.type==='error')reject(Error(data.message));
      else if(data.type==='progress')onProgress(data);
    };
    worker.postMessage(request);
  }).finally(()=>worker.terminate());
}
const withoutExecution=data=>data.results.map(({result,...plan})=>{const {execution,...values}=result;return {...plan,result:values};});

test('browser worker limits leave CPU headroom and default to at most four',()=>{
  assert.deepEqual(browserWorkerLimits(1),{maxWorkers:1,recommendedWorkers:1});
  assert.deepEqual(browserWorkerLimits(8),{maxWorkers:7,recommendedWorkers:4});
  assert.deepEqual(browserWorkerLimits(32),{maxWorkers:8,recommendedWorkers:4});
  assert.equal(browserWorkerLimits(undefined).recommendedWorkers>=1,true);
  for(const workers of [0,9,1.5,NaN])assert.throws(()=>new BrowserRunWorker({workers}));
});

const cases=[
  ['seven strategies / legacy / no sponsorship / seed zero',{config:{...DEFAULT_CONFIG,seasons:7,weeks:16,timingMode:0,referralMode:0,visaShare:0,seed:0},mode:'mixed'}],
  ['12,000 people / twelve strategies / 26 weeks / mixed sponsorship',{config:{...LARGE_CONFIG,seasons:5,weeks:26},mode:'mixed'}],
  ['all sponsored / maximum seed / zero strategy shares',{config:{...DEFAULT_CONFIG,seasons:4,visaShare:1,seed:4294967295,strategyCount:12,mixture:[20,0,0,0,0,1,0,0,0,79,0,0]},mode:'mixed'}],
  ['five ecology scenarios',{config:{...DEFAULT_CONFIG,seasons:2},mode:'ecology'}],
  ['six-point sweep',{config:{...DEFAULT_CONFIG,seasons:2},mode:'sweep',sweepKey:'aiReduction'}],
  ['five-point sponsorship sweep',{config:{...DEFAULT_CONFIG,seasons:2},mode:'sweep',sweepKey:'visaShare'}],
  ['three-point referral sweep',{config:{...DEFAULT_CONFIG,seasons:2},mode:'sweep',sweepKey:'referralShare'}],
];
for(const [name,request] of cases)test(`browser pool equals unchanged serial worker and runBatch: ${name}`,async()=>{
  const baseline=await run(new NodeWebWorker(new URL('../dist/worker.js',import.meta.url)),request);
  const direct=experimentPlans(request).map(plan=>{
    const result=runBatch(plan.config,plan.mix);if(request.mode!=='mixed')result.replay=null;
    return {...plan,result};
  });
  assert.deepEqual(baseline.results,direct);
  for(const workers of [1,2,4]){
    let previous=0;
    const done=await run(new BrowserRunWorker({workers,WorkerClass:NodeWebWorker}),request,p=>{
      assert.ok(p.done>previous&&p.done<=p.total);previous=p.done;
      assert.equal(p.total,request.config.seasons*direct.length);
    });
    assert.equal(JSON.stringify(withoutExecution(done)),JSON.stringify(baseline.results));
    assert.equal(previous,request.config.seasons*direct.length);
    assert.equal(done.execution.workers,Math.min(workers,previous));
  }
});

test('out-of-order completion is aggregated in order with a bounded result buffer',async()=>{
  const arrival=[];
  class DelayedWorker extends NodeWebWorker{
    constructor(url){
      super(url);this.thread.removeAllListeners('message');
      this.thread.on('message',data=>{
        const emit=()=>{arrival.push(data.index);this.onmessage?.({data});};
        if(data.index===0)setTimeout(emit,350);else emit();
      });
    }
  }
  const request={config:{...DEFAULT_CONFIG,seasons:20},mode:'mixed'};
  const worker=new BrowserRunWorker({workers:4,WorkerClass:DelayedWorker});
  const result=await run(worker,request,()=>assert.ok(worker.waiting.size<=8));
  assert.notEqual(arrival[0],0);
  assert.deepEqual(withoutExecution(result)[0].result,runBatch(request.config));
});

test('cancellation suppresses stale results and a fresh run remains correct',async()=>{
  const worker=new BrowserRunWorker({workers:4,WorkerClass:NodeWebWorker});let messages=0;
  await new Promise((resolve,reject)=>{
    worker.onerror=reject;worker.onmessage=()=>{messages++;worker.terminate();resolve();};
    worker.postMessage({config:{...LARGE_CONFIG,seasons:1000},mode:'mixed'});
  });
  const request={config:{...DEFAULT_CONFIG,seasons:3,seed:99},mode:'mixed'};
  const next=await run(new BrowserRunWorker({workers:2,WorkerClass:NodeWebWorker}),request);
  assert.equal(messages,1);assert.equal(worker.workers.length,0);
  assert.deepEqual(withoutExecution(next)[0].result,runBatch(request.config));
});

test('worker failure terminates the entire pool and emits no completed result',async()=>{
  const created=[];
  class BrokenWorker{
    constructor(){created.push(this);}
    postMessage(data){if(data.type==='season')queueMicrotask(()=>this.onerror?.(Error('module failed')));}
    terminate(){this.terminated=true;}
  }
  const worker=new BrowserRunWorker({workers:4,WorkerClass:BrokenWorker});
  await assert.rejects(run(worker,{config:{...DEFAULT_CONFIG,seasons:10},mode:'mixed'}),/module failed/);
  assert.equal(created.length,4);assert.ok(created.every(w=>w.terminated));
});
