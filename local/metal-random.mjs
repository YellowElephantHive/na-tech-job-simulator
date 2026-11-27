import {createRequire} from 'node:module';
const native=createRequire(import.meta.url)('./build/metal-random.node');
export const metalInfo=()=>native.info();
export const fillMetal=(buffer,state)=>native.fill(buffer,state);
export function metalRandom(seed,blockSize=1048576){
  let state=seed>>>0,index=0,values=new Uint32Array(8192);
  state=native.fill(values,state);
  return ()=>{
    if(index===values.length){if(values.length!==blockSize)values=new Uint32Array(blockSize);state=native.fill(values,state);index=0;}
    return values[index++]/4294967296;
  };
}
