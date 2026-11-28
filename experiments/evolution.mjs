// Population adaptation is an outer experiment; the hiring engine stays unchanged.
export const FREE_STRATEGIES=[1,2,3,4,6];
export const ALL_FREE_STRATEGIES=[1,2,3,4,6,7,8,9,10,11];
export const FIXED_SHARES={0:20,5:1};
export function normalizeFree(values,floor=0,freeStrategies=FREE_STRATEGIES){
  if(!Array.isArray(freeStrategies)||!freeStrategies.length||new Set(freeStrategies).size!==freeStrategies.length||freeStrategies.some(k=>!Number.isInteger(k)||k<0||k>=12||k===0||k===5))throw Error('Invalid free strategies');
  if(!Number.isFinite(floor)||floor<0||floor*freeStrategies.length>=79)throw Error('Invalid exploration floor');
  const out=Array(12).fill(0);out[0]=20;out[5]=1;
  const remaining=new Set(freeStrategies);let budget=79;
  for(const k of freeStrategies)if(!Number.isFinite(values[k])||values[k]<0)throw Error('Invalid share');
  while(remaining.size){
    const sum=[...remaining].reduce((n,k)=>n+values[k],0);
    const proposed=[...remaining].map(k=>[k,sum?budget*values[k]/sum:budget/remaining.size]);
    const clamped=proposed.filter(([,v])=>v<floor);
    if(!clamped.length){for(const [k,v] of proposed)out[k]=v;break;}
    for(const [k] of clamped){out[k]=floor;remaining.delete(k);budget-=floor;}
  }
  return out;
}
export function replicatorStep(shares,rates,{learningRate=.8,floor=.25,selectionPower=1,freeStrategies=FREE_STRATEGIES}={}){
  if(!(learningRate>0&&learningRate<=1))throw Error('Invalid learning rate');
  if(!(selectionPower>=1&&selectionPower<=8))throw Error('Invalid selection power');
  const current=normalizeFree(shares,floor,freeStrategies);
  for(const k of freeStrategies)if(!Number.isFinite(rates[k])||rates[k]<0||rates[k]>1)throw Error('Invalid fitness');
  const mean=freeStrategies.reduce((n,k)=>n+current[k]*rates[k],0)/79;
  if(!mean)return current;
  return normalizeFree(current.map((p,k)=>p*Math.pow((1-learningRate)+learningRate*rates[k]/mean,selectionPower)),floor,freeStrategies);
}
export function meanShares(history){
  return Array.from({length:12},(_,k)=>history.reduce((n,r)=>n+r.shares[k],0)/history.length);
}
export function convergence(history,{window=8,shareTolerance=.4,payoffTolerance=.005,floor=.25,freeStrategies=FREE_STRATEGIES}={}){
  // A numerical stopping rule only; held-out fitness and invasion checks can reject the candidate.
  if(history.length<window*2)return {stable:false,reason:'insufficient rounds'};
  const recent=history.slice(-window),earlier=history.slice(-2*window,-window),a=meanShares(earlier),b=meanShares(recent);
  const drift=Math.max(...freeStrategies.map(k=>Math.abs(a[k]-b[k])));
  const active=freeStrategies.filter(k=>b[k]>floor*2);
  const rates=Array.from({length:12},(_,k)=>recent.reduce((n,r)=>n+r.rates[k],0)/window);
  const gap=Math.max(...active.map(k=>rates[k]))-Math.min(...active.map(k=>rates[k]));
  return {stable:drift<shareTolerance&&gap<payoffTolerance,drift,gap,active,mean:b,meanRates:rates};
}
export function roundedCandidate(shares,{removeBelow=.5,freeStrategies=FREE_STRATEGIES}={}){
  const clean=normalizeFree(shares.map((p,k)=>freeStrategies.includes(k)&&p<removeBelow?0:p),0,freeStrategies);
  // Integer UI weights summing to 1,000 preserve fixed 20% and 1% exactly.
  const units=clean.map(p=>Math.floor(p*10+1e-9));
  const order=freeStrategies.filter(k=>clean[k]>0).sort((a,b)=>(clean[b]*10-units[b])-(clean[a]*10-units[a])||a-b);
  for(let i=0,left=1000-units.reduce((a,b)=>a+b,0);i<left;i++)units[order[i%order.length]]++;
  return {weights:units,shares:units.map(v=>v/10)};
}
