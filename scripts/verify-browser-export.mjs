import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runBatch,VERSION} from '../dist/engine.js';

const [input,output]=process.argv.slice(2);
if(!input)throw Error('Usage: node scripts/verify-browser-export.mjs <mixed-export.json> [report.json]');
const raw=readFileSync(input,'utf8'),payload=JSON.parse(raw);
assert.equal(payload.mode,'mixed');assert.equal(payload.result.version,VERSION);
const {execution,...actual}=payload.result;
const expected=JSON.parse(JSON.stringify(runBatch(actual.config))),differences=[];
function compare(a,b,path=''){
  if(a===b)return;
  if(a&&b&&typeof a==='object'&&typeof b==='object'){
    assert.equal(Array.isArray(a),Array.isArray(b),path);
    assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),path);
    for(const key of Object.keys(a))compare(a[key],b[key],path?`${path}.${key}`:key);
    return;
  }
  // Browser and Node transcendental math may differ in final binary digits.
  // Every outcome/count/aggregate/frame still requires exact equality.
  assert.match(path,/^replay\.agents\.\d+\.(skill|pedigree)$/);
  assert.equal(typeof a,'number');assert.equal(typeof b,'number');
  const delta=Math.abs(a-b);assert.ok(delta<=1e-12,`${path}: ${delta}`);
  differences.push({path,browser:a,node:b,absoluteDifference:delta});
}
compare(actual,expected);
const sha=value=>createHash('sha256').update(value).digest('hex');
const {replay:actualReplay,...actualAggregate}=actual;
const {replay:expectedReplay,...expectedAggregate}=expected;
assert.deepEqual(actualAggregate,expectedAggregate);
assert.deepEqual(actualReplay.frames,expectedReplay.frames);
const report={createdAt:new Date().toISOString(),modelVersion:VERSION,node:process.version,platform:process.platform,arch:process.arch,config:actual.config,execution,inputSHA256:sha(raw),aggregateExactlyEqual:true,replayFramesExactlyEqual:true,aggregateSHA256:sha(JSON.stringify(actualAggregate)),maxAbsoluteDifference:Math.max(0,...differences.map(x=>x.absoluteDifference)),differences,passed:true};
if(output)writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:true,aggregateExactlyEqual:true,replayFramesExactlyEqual:true,initialTraitDifferences:differences.length,maxAbsoluteDifference:report.maxAbsoluteDifference}));
