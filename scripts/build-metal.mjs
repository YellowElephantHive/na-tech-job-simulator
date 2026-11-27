import {existsSync,mkdirSync,statSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
if(process.platform!=='darwin')throw Error('Metal backend requires macOS. CPU local mode remains available.');
const headers=[process.env.NODE_INCLUDE_DIR,resolve(dirname(process.execPath),'../include/node'),'/opt/homebrew/include/node','/usr/local/include/node'].filter(Boolean).find(p=>existsSync(resolve(p,'node_api.h')));
if(!headers)throw Error('Node.js headers not found. Set NODE_INCLUDE_DIR to the directory containing node_api.h.');
const source=resolve(root,'local/metal-random.mm'),output=resolve(root,'local/build/metal-random.node');
mkdirSync(dirname(output),{recursive:true});
if(!existsSync(output)||statSync(source).mtimeMs>statSync(output).mtimeMs||process.argv.includes('--force')){
  const r=spawnSync('xcrun',['clang++','-std=c++17','-O3','-fno-fast-math','-ffp-contract=off','-fobjc-arc','-bundle','-undefined','dynamic_lookup','-I',headers,'-framework','Foundation','-framework','Metal',source,'-o',output],{stdio:'inherit'});
  if(r.status!==0)process.exit(r.status||1);
}
console.log('Metal backend ready.');
