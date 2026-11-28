import {readFile,writeFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import assert from 'node:assert/strict';
import {STRATEGIES} from '../dist/engine.js';

const report=JSON.parse(await readFile('docs/benchmarks/hybrid-evolution-2026-11-28.json','utf8'));
const names=STRATEGIES.map(s=>s.name),countRows=[],shareRows=[];
// Six explicitly labelled, non-overlapping groups preserve all twelve strategies.
const groups=[{name:'內推刷題派',ids:[9]},{name:'社交王',ids:[2]},{name:'刷題僧',ids:[1]},
  {name:'其餘七種可移動策略',ids:[3,4,6,7,8,10,11]},{name:'海投王（固定）',ids:[0]},{name:'作弊仔（固定）',ids:[5]}];
assert.equal(new Set(groups.flatMap(g=>g.ids)).size,12);
for(const r of report.learning.rounds){
  assert.equal(r.marketPeople.reduce((n,v)=>n+v,0),12000);
  assert.equal(r.requiredCounts.reduce((n,v)=>n+v,0),1200*r.seasons);
  shareRows.push([r.round+1,...groups.map(g=>g.ids.reduce((n,k)=>n+r.marketPeople[k],0))]);
  for(let k=0;k<12;k++){
    assert.ok(r.requiredWins[k]<=r.requiredCounts[k]);
    countRows.push([r.round+1,names[k],r.marketPeople[k],r.seasons,r.requiredCounts[k],r.requiredWins[k]]);
  }
}
for(const [label,r] of [['最終候選',report.final],['共同回歸',report.jointInvasion],['少數 hybrid',report.legacyInvasion]]){
  assert.equal(r.marketPeople.reduce((n,v)=>n+v,0),12000);
  for(const s of r.required)countRows.push([label,names[s.id],r.marketPeople[s.id],r.seasons,s.n,s.wins]);
}
const rows=report.jointInvasion.required.map(s=>{
  assert.ok(s.n>0);assert.equal(s.winRate,s.wins/s.n);
  return [names[s.id],s.winRate,Math.max(0,s.winRate-s.ci),Math.min(1,s.winRate+s.ci),s.wins,s.n,report.jointInvasion.marketPeople[s.id]/120,report.jointInvasion.seasons];
}).sort((a,b)=>b[1]-a[1]);
const shares={id:'hybrid-evolution-shares-chart',title:`十二策略：${report.learning.rounds.length} 輪人口演化`,description:'每季 12,000 人；海投固定 20%、作弊固定 1%。其餘十種從各 7.9% 開始，以需贊助者勝率更新；每輪 50 季，探索下限各 0.25%。',height:300,
  spec:{type:'stackedArea',x:'輪次',y:groups.map(g=>g.name),xLabel:'策略更新輪次（非實際週數）',yLabel:'每季全市場人數',yDomain:[0,12000],valueFormat:{style:'decimal',maximumFractionDigits:0}},
  columns:['輪次',...groups.map(g=>g.name)],rows:shareRows};
const activeText=report.active.map(k=>`${STRATEGIES[k].short} ${report.jointInvasion.marketPeople[k]/120}%`).join('、');
const rates={id:'hybrid-evolution-invasion-chart',title:'其他策略各以 1% 回歸，誰仍占優？',description:`獨立 ${report.jointInvasion.seasons.toLocaleString()} 季；${activeText}，海投 20%、作弊 1%。橫線為模型回報的 95% 區間。`,height:430,
  spec:{type:'horizontalBar',x:'勝率',y:'策略',xLabel:'需贊助者 26 週內接受 Offer',sortOrder:'original',showValues:true,valueFormat:{style:'percent',maximumFractionDigits:2},
    uncertainty:{lower:'下限',upper:'上限',style:'bars',label:'95% 區間'},
    tooltipFields:[{field:'錄用人次',label:'需贊助錄用人次'},{field:'參賽人次',label:'需贊助參賽人次'},{field:'市場占比',label:'市場占比（%）'},{field:'招募季數',label:'招募季數'}]},
  columns:['策略','勝率','下限','上限','錄用人次','參賽人次','市場占比','招募季數'],rows};
const safeJSON=value=>JSON.stringify(value).replaceAll('<','\\u003c');
let html=await readFile('experiments/hybrid-evolution-chart.template.html','utf8');
html=html.replace('__SHARES_CONFIG__',safeJSON(shares)).replace('__RATES_CONFIG__',safeJSON(rates)).replace('__COUNT_ROWS__',safeJSON(countRows));
assert.ok(!/__\w+__/.test(html));
const path=process.argv[2];assert.ok(path&&isAbsolute(path),'Provide an absolute visualization destination');
await writeFile(path,html);
console.log(JSON.stringify({path,rounds:report.learning.rounds.length,charts:2,bytes:Buffer.byteLength(html)}));
