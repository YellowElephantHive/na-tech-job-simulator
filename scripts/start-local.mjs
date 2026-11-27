import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
if(process.platform==='darwin'){
  const r=spawnSync(process.execPath,[fileURLToPath(new URL('./build-metal.mjs',import.meta.url))],{stdio:'inherit'});
  if(r.status!==0)console.error('Metal build failed; starting local CPU mode.');
}
await import('../local/server.mjs');
