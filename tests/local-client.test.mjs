import test from 'node:test';
import assert from 'node:assert/strict';
import {LocalRunWorker} from '../dist/local-client.js';

const request={mode:'mixed',config:{population:12000,seasons:1000,mixture:[20,20,20,20,4,1,15]}};
function client(){
  const worker=new LocalRunWorker({backend:'metal',workers:4}),messages=[],errors=[];
  worker.onmessage=e=>messages.push(e.data);worker.onerror=e=>errors.push(e);
  return {worker,messages,errors};
}
const done={type:'done',results:[{result:{seasons:1000}}]};
const stream=chunks=>new Response(new ReadableStream({start(c){for(const chunk of chunks)c.enqueue(new TextEncoder().encode(chunk));c.close();}}));

test('unavailable service gives actionable error and retry keeps request',async t=>{
  const sent=[];let calls=0;
  t.mock.method(globalThis,'fetch',async(url,options)=>{sent.push(JSON.parse(options.body));if(!calls++)throw new TypeError('Failed to fetch');return stream([JSON.stringify(done)+'\n']);});
  const first=client();await first.worker.run(request);
  assert.equal(first.errors[0].code,'LOCAL_CONNECTION_FAILED');
  assert.match(first.errors[0].message,/Start Local.command/);
  assert.match(first.errors[0].message,/參數會保留/);
  assert.deepEqual(first.messages,[]);
  const retry=client();await retry.worker.run(request);
  assert.deepEqual(retry.errors,[]);assert.deepEqual(retry.messages,[{type:'connected'},done]);
  assert.deepEqual(sent[0],sent[1]);assert.equal(sent[1].backend,'metal');
});

test('split progress and completion messages survive chunk boundaries',async t=>{
  const progress={type:'progress',done:4,total:1000};
  const text=JSON.stringify(progress)+'\n'+JSON.stringify(done)+'\n';
  t.mock.method(globalThis,'fetch',async()=>stream([text.slice(0,7),text.slice(7,40),text.slice(40)]));
  const c=client();await c.worker.run(request);
  assert.deepEqual(c.errors,[]);assert.deepEqual(c.messages,[{type:'connected'},progress,done]);
});

test('HTTP validation error remains distinct from connection failure',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({error:'Invalid compute settings'}),{status:400}));
  const c=client();await c.worker.run(request);
  assert.equal(c.errors[0].message,'Invalid compute settings');assert.equal(c.errors[0].code,undefined);
  assert.deepEqual(c.messages,[]);
});

test('busy server can release its cancelled run before retry',async t=>{
  let calls=0;t.mock.method(globalThis,'fetch',async()=>calls++?stream([JSON.stringify(done)+'\n']):new Response('{}',{status:409}));
  const c=client();await c.worker.run(request);
  assert.equal(calls,2);assert.deepEqual(c.errors,[]);assert.deepEqual(c.messages.at(-1),done);
});

test('connection lost while streaming does not report success',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(new ReadableStream({start(c){c.error(new TypeError('network error'));}})));
  const c=client();await c.worker.run(request);
  assert.equal(c.errors[0].code,'LOCAL_STREAM_INTERRUPTED');assert.match(c.errors[0].message,/尚未收到完整結果/);
  assert.deepEqual(c.messages,[{type:'connected'}]);
});

test('clean EOF without done is incomplete; server error is preserved',async t=>{
  let calls=0;const error={type:'error',message:'GPU computation failed'};
  t.mock.method(globalThis,'fetch',async()=>stream(calls++?[JSON.stringify(error)+'\n']:[]));
  const c=client();await c.worker.run(request);assert.equal(c.errors[0].code,'LOCAL_STREAM_INTERRUPTED');
  const next=client();await next.worker.run(request);assert.deepEqual(next.errors,[]);assert.deepEqual(next.messages.at(-1),error);
});

test('intentional cancellation does not show a connection error',async t=>{
  t.mock.method(globalThis,'fetch',async(url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true})));
  const c=client(),running=c.worker.run(request);c.worker.terminate();await running;
  assert.deepEqual(c.errors,[]);assert.deepEqual(c.messages,[]);
});
