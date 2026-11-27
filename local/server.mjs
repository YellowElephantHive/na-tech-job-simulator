import http from 'node:http';
import {readFile,writeFile,mkdir,rename,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {runLocal,maxWorkers,recommendedWorkers} from './runner.mjs';
import {experimentPlans} from '../dist/experiments.js';
import {VERSION} from '../dist/engine.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),dist=resolve(root,'dist'),cache=resolve(root,'outputs/local-cache');
const port=Number(process.env.NA_TECH_PORT||4180);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid NA_TECH_PORT');
let metal=null,metalError=null;
try{metal=(await import('./metal-random.mjs')).metalInfo();}catch(e){metalError=e.message;}
const fingerprint=createHash('sha256');for(const p of ['dist/engine.js','dist/experiments.js','local/runner.mjs','local/season-worker.mjs','local/metal-random.mm','local/metal-random.mjs'])fingerprint.update(await readFile(resolve(root,p)));
const engineHash=fingerprint.digest('hex');await mkdir(cache,{recursive:true});
const lastResult=resolve(root,'outputs/local-last-result.json');let savedSequence=0;
async function saveLast(result){if(result.mode!=='mixed')return;const temp=lastResult+`.${process.pid}.${savedSequence++}.tmp`;await writeFile(temp,JSON.stringify(result.results[0].result));await rename(temp,lastResult);}
const origins=new Set([`http://127.0.0.1:${port}`,`http://localhost:${port}`]),hosts=new Set([`127.0.0.1:${port}`,`localhost:${port}`]);
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
let active=null;
const server=http.createServer(async(req,res)=>{
  try{
    if(!hosts.has(req.headers.host)){json(res,403,{error:'Local access only'});return;}
    if(req.headers.origin&&!origins.has(req.headers.origin)){json(res,403,{error:'Origin is not allowed'});return;}
    const url=new URL(req.url,'http://localhost');
    if(req.method==='GET'&&url.pathname==='/api/capabilities'){json(res,200,{local:true,modelVersion:VERSION,metal:!!metal,device:metal?.device,unifiedMemory:metal?.unifiedMemory,metalError,maxWorkers,recommendedWorkers});return;}
    if(req.method==='GET'&&url.pathname==='/api/last-result'){try{const result=JSON.parse(await readFile(lastResult,'utf8'));if(result.version!==VERSION){json(res,404,{error:'No result for this model version'});return;}json(res,200,result);}catch(e){if(e.code!=='ENOENT')throw e;json(res,404,{error:'No completed local run'});}return;}
    if(req.method==='POST'&&url.pathname==='/api/run'){
      if(!req.headers['content-type']?.startsWith('application/json')){json(res,415,{error:'JSON required'});return;}
      let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>65536){json(res,413,{error:'Request is too large'});return;}chunks.push(chunk);}
      const request=JSON.parse(Buffer.concat(chunks).toString());
      if(request.modelVersion&&request.modelVersion!==VERSION){json(res,409,{error:'模型版本不同，請重新啟動本機服務並重新整理網頁。'});return;}
      experimentPlans(request);
      if(!['cpu','metal'].includes(request.backend)||!Number.isInteger(request.workers)||request.workers<1||request.workers>maxWorkers){json(res,400,{error:'Invalid compute settings'});return;}
      if(request.backend==='metal'&&!metal){json(res,400,{error:'Metal unavailable: '+metalError});return;}
      if(active){json(res,409,{error:'另一個本機實驗仍在運算，請先停止。'});return;}
      const key=createHash('sha256').update(engineHash+JSON.stringify({config:request.config,mode:request.mode,sweepKey:request.sweepKey,backend:request.backend,workers:request.workers})).digest('hex');
      const cacheFile=resolve(cache,key+'.json');
      try{
        const stored=JSON.parse(await readFile(cacheFile,'utf8'));stored.execution={...stored.execution,cacheHit:true};for(const p of stored.results)p.result.execution=stored.execution;
        await saveLast(stored);res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store'});res.end(JSON.stringify(stored)+'\n');return;
      }catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e;}
      if(active){json(res,409,{error:'另一個本機實驗仍在運算，請先停止。'});return;}
      const controller=new AbortController();active=controller;
      res.writeHead(200,{'Content-Type':'application/x-ndjson','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.flushHeaders();
      res.on('close',()=>{if(!res.writableEnded){controller.abort();if(active===controller)active=null;}});
      try{
        const result=await runLocal(request,{signal:controller.signal,onProgress:p=>{if(!res.destroyed)res.write(JSON.stringify(p)+'\n');}});
        if(!controller.signal.aborted){const contents=JSON.stringify(result);const temp=cacheFile+'.tmp';await writeFile(temp,contents);await rename(temp,cacheFile);await saveLast(result);if(!res.destroyed)res.end(contents+'\n');}
      }catch(e){if(!res.destroyed)res.end(JSON.stringify({type:'error',message:e.message})+'\n');}
      finally{if(active===controller)active=null;}
      return;
    }
    if(req.method!=='GET'&&req.method!=='HEAD'){json(res,405,{error:'Method not allowed'});return;}
    if(url.pathname.startsWith('/api/')){json(res,404,{error:'Not found'});return;}
    const path=resolve(dist,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!path.startsWith(dist+'/')){json(res,403,{error:'Invalid path'});return;}
    const info=await stat(path);if(!info.isFile()){json(res,404,{error:'Not found'});return;}
    const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml'};
    res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
  }catch(e){if(!res.headersSent)json(res,e.code==='ENOENT'?404:400,{error:e.message});else if(!res.destroyed)res.end();}
});
server.listen(port,'127.0.0.1',()=>{console.log(`NA-Tech local: http://127.0.0.1:${port}\n${metal?'Metal: '+metal.device:'CPU mode: '+metalError}\nParallel workers: ${recommendedWorkers} (adjustable)\nCtrl+C to stop.`);});
server.on('error',e=>{console.error(e.message);process.exitCode=1;});
const stop=()=>{active?.abort();server.close(()=>process.exit(0));server.closeAllConnections();};
process.on('SIGINT',stop);process.on('SIGTERM',stop);
