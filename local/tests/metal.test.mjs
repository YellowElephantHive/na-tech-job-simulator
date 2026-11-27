import test from 'node:test';
import assert from 'node:assert/strict';
import {random,simulateSeason,runBatch,DEFAULT_CONFIG,LARGE_CONFIG} from '../../dist/engine.js';
import {experimentPlans} from '../../dist/experiments.js';
import {metalRandom,metalInfo,fillMetal} from '../metal-random.mjs';
import {runLocal} from '../runner.mjs';

test('Metal RNG matches 30 million reference draws across Float64 precision boundaries',()=>{
  const expected=random(2026),actual=metalRandom(2026);
  for(let i=0;i<30000000;i++)assert.equal(actual(),expected(),`draw ${i}`);
  assert.ok(metalInfo().numbers>=30000000);assert.ok(metalInfo().dispatches>0);
});
test('Metal validates buffer arguments and preserves edge seeds',()=>{
  assert.throws(()=>fillMetal(new Float32Array(8),0));
  for(const seed of [0,1,2147483647,4294967295]){const a=random(seed),b=metalRandom(seed,16384);for(let i=0;i<25000;i++)assert.equal(a(),b());}
});
test('Full season, finite HC and all participant frames are identical on Metal',()=>{
  for(const config of [DEFAULT_CONFIG,{...LARGE_CONFIG,weeks:26},{...DEFAULT_CONFIG,visaShare:1,seed:99}]){
    assert.deepEqual(simulateSeason(config,null,0,true,metalRandom),simulateSeason(config,null,0,true));
  }
});
test('Parallel CPU and Metal aggregate in seed order without changing results',async()=>{
  const config={...DEFAULT_CONFIG,population:1400,seasons:8,strategyCount:12,mixture:[9,0,0,0,1,0,0,0,0,0,0,0]},expected=runBatch(config);
  for(const backend of ['cpu','metal']){
    const done=await runLocal({config,mode:'mixed',backend,workers:4}),{execution,...result}=done.results[0].result;
    assert.deepEqual(result,expected);assert.equal(execution.workers,4);if(backend==='metal')assert.ok(execution.gpu.numbers>0);
  }
});
test('Ecology and sensitivity retain their original scenario definitions',async()=>{
  for(const mode of ['ecology','sweep']){
    const request={config:{...DEFAULT_CONFIG,seasons:2},mode,sweepKey:'visaShare',backend:'metal',workers:2};
    const plans=experimentPlans(request),done=await runLocal(request);assert.equal(done.results.length,plans.length);
    for(let i=0;i<plans.length;i++){const expected=runBatch(plans[i].config,plans[i].mix);expected.replay=null;const {execution,...actual}=done.results[i].result;assert.deepEqual(actual,expected);}
  }
});
test('Cancelling a batch terminates all remaining work',async()=>{
  const controller=new AbortController();let progress=0;
  await assert.rejects(runLocal({config:{...LARGE_CONFIG,seasons:1000},mode:'mixed',backend:'metal',workers:2},{signal:controller.signal,onProgress:()=>{progress++;controller.abort();}}),/Cancelled/);
  assert.equal(progress,1);
});
