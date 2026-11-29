import {BrowserRunWorker} from '../../dist/browser-runner.js';
import {DEFAULT_CONFIG,LARGE_CONFIG,VERSION} from '../../dist/engine.js';
const $=id=>document.getElementById(id);
const strip=data=>data.results.map(({result,...plan})=>{const {execution,...values}=result;return {...plan,result:values};});
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
function run(worker,request,onProgress=()=>{}){
  return new Promise((resolve,reject)=>{
    worker.onerror=error=>reject(Error(error.message||'Worker failed'));
    worker.onmessage=({data})=>{
      if(data.type==='done')resolve(data);
      else if(data.type==='error')reject(Error(data.message));
      else if(data.type==='progress')onProgress(data);
    };worker.postMessage(request);
  }).finally(()=>worker.terminate());
}
function assert(ok,message){if(!ok)throw Error(message);}
let report;
$('download').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='browser-worker-verification.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('run').onclick=async()=>{
  $('run').disabled=true;$('checks').textContent='';$('download').disabled=true;
  report={createdAt:new Date().toISOString(),modelVersion:VERSION,userAgent:navigator.userAgent,hardwareConcurrency:navigator.hardwareConcurrency,comparisons:[],checks:[],passed:false};
  const log=text=>{const item=document.createElement('li');item.className='pass';item.textContent=text;$('checks').append(item);};
  try{
    const cases=[
      ['Seven strategies; legacy; no sponsorship; seed 0',{config:{...DEFAULT_CONFIG,seasons:7,weeks:16,timingMode:0,referralMode:0,visaShare:0,seed:0},mode:'mixed'}],
      ['12,000 people; twelve strategies; 26 weeks',{config:{...LARGE_CONFIG,seasons:8,weeks:26},mode:'mixed'}],
      ['All sponsored; sparse mixture; maximum seed',{config:{...DEFAULT_CONFIG,seasons:4,strategyCount:12,visaShare:1,seed:4294967295,mixture:[20,0,0,0,0,1,0,0,0,79,0,0]},mode:'mixed'}],
      ['Five ecology scenarios',{config:{...DEFAULT_CONFIG,seasons:2},mode:'ecology'}],
      ['Six-point AI sweep',{config:{...DEFAULT_CONFIG,seasons:2},mode:'sweep',sweepKey:'aiReduction'}],
      ['Five-point sponsorship sweep',{config:{...DEFAULT_CONFIG,seasons:2},mode:'sweep',sweepKey:'visaShare'}],
      ['Three-point referral sweep',{config:{...DEFAULT_CONFIG,seasons:2},mode:'sweep',sweepKey:'referralShare'}],
    ];
    for(const [name,request] of cases){
      $('status').textContent=`${name}: original serial worker`;
      const start=performance.now(),baseline=await run(new Worker(new URL('../../dist/worker.js',import.meta.url),{type:'module'}),request);
      const baselineSeconds=(performance.now()-start)/1000,expected=JSON.stringify(baseline.results),sha256=await digest(expected);
      for(const workers of [1,2,4]){
        let previous=0;
        const actual=await run(new BrowserRunWorker({workers}),request,p=>{
          assert(p.done>previous&&p.done<=p.total,'Progress must be monotonic and bounded');previous=p.done;
          $('status').textContent=`${name}: ${workers} workers; ${p.done}/${p.total}`;
        });
        const text=JSON.stringify(strip(actual)),actualHash=await digest(text);
        assert(text===expected,`${name}: ${workers} workers differ from serial output`);
        assert(previous===request.config.seasons*baseline.results.length,'Incomplete progress');
        report.comparisons.push({name,request,workers,sha256:actualHash,referenceSha256:sha256,identical:true,baselineSeconds,seconds:actual.execution.seconds});
        log(`PASS: ${name}, ${workers} workers, full output SHA-256 ${actualHash.slice(0,16)}…`);
      }
    }
    // Cancel a real pool, then run another seed. A stale completion must not leak.
    let messages=0;
    const cancelled=new BrowserRunWorker({workers:4});
    await new Promise((resolve,reject)=>{
      cancelled.onerror=reject;cancelled.onmessage=()=>{messages++;cancelled.terminate();resolve();};
      cancelled.postMessage({config:{...LARGE_CONFIG,seasons:1000},mode:'mixed'});
    });
    const request={config:{...DEFAULT_CONFIG,seasons:3,seed:99},mode:'mixed'};
    const next=await run(new BrowserRunWorker({workers:2}),request);
    const reference=await run(new Worker(new URL('../../dist/worker.js',import.meta.url),{type:'module'}),request);
    assert(messages===1&&cancelled.workers.length===0,'Cancelled pool delivered stale messages');
    assert(JSON.stringify(strip(next))===JSON.stringify(reference.results),'Restart differs from reference');
    report.checks.push('Native worker cancellation and clean restart');log('PASS: cancel, terminate all workers, restart with a new seed');
    class MissingWorker extends Worker{constructor(){super(new URL('./intentionally-missing-worker.js',import.meta.url),{type:'module'});}}
    const broken=new BrowserRunWorker({workers:4,WorkerClass:MissingWorker});let failed=false;
    try{await run(broken,request);}catch{failed=true;}
    assert(failed&&broken.workers.length===0,'Worker loading failure did not terminate pool');
    report.checks.push('Native worker module-load error cleanup');log('PASS: module loading failure terminates the entire pool');
    report.passed=true;$('status').textContent=`PASS: ${report.comparisons.length} exact comparisons + ${report.checks.length} lifecycle checks`;
  }catch(error){report.error=error.message;$('status').textContent=`FAIL: ${error.message}`;}
  $('report').textContent=JSON.stringify(report,null,2);$('download').disabled=false;$('run').disabled=false;
};
