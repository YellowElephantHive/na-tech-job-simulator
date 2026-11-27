import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runBatch,DEFAULT_CONFIG} from '../dist/engine.js';
import {cohortStats,cohortPopulation,resultCSV} from '../dist/result-data.js';
import {pct,lineChart} from '../dist/visuals.js';
test('歷史全員資料正確歸類，保留模型版本並讓不存在的族群為空',()=>{
  const r=JSON.parse(readFileSync(new URL('../dist/baseline.json',import.meta.url)));
  assert.equal(cohortPopulation(r,'unrestricted'),700);assert.equal(cohortPopulation(r,'required'),0);
  assert.deepEqual(cohortStats(r,'unrestricted'),r.stats);assert.ok(cohortStats(r,'required').every(s=>s.winRate===null));
  assert.equal(r.version,'1.0.0');
});
test('CSV 同時匯出兩群與整體，空族群留白而非偽造零勝率',()=>{
  const r=runBatch({...DEFAULT_CONFIG,seasons:1,visaShare:0}),csv=resultCSV([{label:'測試',result:r}]);
  const lines=csv.split('\r\n');assert.equal(lines.length,1+7*3);
  assert.ok(lines[0].includes('"model_version","cohort"'));assert.ok(lines[0].includes('"visa_rejection_rate"'));
  const empty=lines.find(l=>l.includes('"需要贊助","AI 海投王"'));
  assert.ok(empty.includes('"2026","0","0","",""'));
  assert.equal(cohortPopulation(r,'all'),700);
});
test('無樣本率顯示破折號，圖表在缺值處斷開',()=>{
  assert.equal(pct(null),'—');assert.equal(pct(0),'0.0%');
  const svg=lineChart([{name:'測試',color:'#fff',values:[.1,null,.3]}],['A','B','C']);
  assert.equal((svg.match(/<polyline/g)||[]).length,2);assert.equal((svg.match(/<circle/g)||[]).length,2);
  assert.ok(!svg.includes('NaN'));assert.ok(!svg.includes('測試 · B'));
});
