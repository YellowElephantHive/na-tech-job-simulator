import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFree,replicatorStep,convergence,roundedCandidate} from '../experiments/evolution.mjs';
const initial=[20,30,30,10,2,1,7,0,0,0,0,0];
test('replicator keeps fixed strategies and total mass while favoring higher fitness',()=>{
  const next=replicatorStep(initial,[0,.2,.1,.1,.1,0,.1,0,0,0,0,0]);
  assert.equal(next[0],20);assert.equal(next[5],1);assert.ok(Math.abs(next.reduce((a,b)=>a+b,0)-100)<1e-10);assert.ok(next[1]>30);assert.ok(next[2]<30);
  const equal=replicatorStep(initial,Array(12).fill(.1));equal.forEach((x,k)=>assert.ok(Math.abs(x-initial[k])<1e-10));
});
test('exploration floor and zero fitness cannot destroy population mass',()=>{
  const c=normalizeFree([20,79,0,0,0,1,0,0,0,0,0,0],.25);
  assert.equal(c[1],78);for(const k of [2,3,4,6])assert.equal(c[k],.25);
  assert.deepEqual(replicatorStep(c,Array(12).fill(0)),c);
  assert.throws(()=>normalizeFree(initial,-1));assert.throws(()=>replicatorStep(initial,Array(12).fill(NaN)));
});
test('convergence requires both stable shares and similar active payoffs',()=>{
  const history=Array.from({length:16},()=>({shares:initial,rates:Array(12).fill(.1)}));
  assert.equal(convergence(history).stable,true);
  assert.equal(convergence(history.slice(0,8)).stable,false);
  const unequal=history.map(h=>({...h,rates:[.1,.2,.1,.1,.1,.1,.1,0,0,0,0,0]}));assert.equal(convergence(unequal).stable,false);
});
test('UI candidate preserves fixed proportions and handles extinct strategies',()=>{
  const c=roundedCandidate([20,35.25,35.25,.25,.25,1,8,0,0,0,0,0]);
  assert.equal(c.weights.reduce((a,b)=>a+b,0),1000);assert.equal(c.weights[0],200);assert.equal(c.weights[5],10);
  assert.equal(c.weights[3],0);assert.equal(c.weights[4],0);assert.ok(c.weights.every(Number.isInteger));
});
test('accelerated updates preserve equal-payoff fixed points and direction',()=>{
  for(const selectionPower of [1,4,8]){
    const equal=replicatorStep(initial,Array(12).fill(.1),{selectionPower});
    equal.forEach((p,k)=>assert.ok(Math.abs(p-initial[k])<1e-10));
    const higher=replicatorStep(initial,[0,.2,.1,.1,.1,0,.1,0,0,0,0,0],{selectionPower});
    assert.ok(higher[1]>30);assert.equal(higher[0],20);assert.equal(higher[5],1);
  }
});
