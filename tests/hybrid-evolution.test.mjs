import test from 'node:test';
import assert from 'node:assert/strict';
import {ALL_FREE_STRATEGIES as freeStrategies,normalizeFree,replicatorStep,roundedCandidate,convergence} from '../experiments/evolution.mjs';
const initial=Array(12).fill(7.9);initial[0]=20;initial[5]=1;
const options={freeStrategies};
test('all ten unfixed strategies receive mass; a fitter hybrid grows without changing anchors',()=>{
  const rates=Array(12).fill(.1);rates[9]=.2;
  const out=replicatorStep(initial,rates,options);
  assert.equal(out[0],20);assert.equal(out[5],1);
  assert.ok(Math.abs(out.reduce((a,b)=>a+b)-100)<1e-10);
  assert.ok(out[9]>7.9);assert.ok(freeStrategies.filter(k=>k!==9).every(k=>out[k]<7.9&&out[k]>0));
});
test('twelve-strategy adaptation is invariant to permutation among free strategy labels',()=>{
  const rates=Array.from({length:12},(_,k)=>(k+1)/20);
  const permutation=[...freeStrategies].reverse();
  const shuffled=[...rates];freeStrategies.forEach((k,i)=>{shuffled[k]=rates[permutation[i]];});
  const a=replicatorStep(initial,rates,options),b=replicatorStep(initial,shuffled,options);
  freeStrategies.forEach((k,i)=>assert.ok(Math.abs(b[k]-a[permutation[i]])<1e-10));
});
test('new hybrids participate in stopping and final integer weights',()=>{
  const shares=normalizeFree(initial,.25,freeStrategies),rates=Array(12).fill(.1);rates[9]=.2;
  assert.equal(convergence(Array.from({length:16},()=>({shares,rates})),options).stable,false);
  const candidate=roundedCandidate(initial,options);
  assert.deepEqual(candidate.weights,[200,79,79,79,79,10,79,79,79,79,79,79]);
  const monopoly=Array(12).fill(0);monopoly[9]=79;
  const floor=normalizeFree(monopoly,.25,freeStrategies);
  assert.equal(floor[9],76.75);
  assert.equal(roundedCandidate(floor,options).weights[9],790);
});
test('fixed strategies and duplicate labels cannot be included in the mobile population',()=>{
  for(const bad of [[0,1],[1,5],[1,1],[],[12]])assert.throws(()=>normalizeFree(initial,.25,bad));
});
