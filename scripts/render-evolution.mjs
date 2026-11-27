import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {STRATEGIES} from '../dist/engine.js';
const folder='outputs/evolution-2026-11-26';
const report=JSON.parse(await readFile('docs/benchmarks/evolution-2026-11-26.json','utf8'));
const names=STRATEGIES.slice(0,7).map(s=>s.short),shareRows=[],rateRows=[],countRows=[];
for(let round=0;round<report.learning.rounds.length;round++){
  const r=JSON.parse(await readFile(folder+`/round-${String(round).padStart(3,'0')}.json`,'utf8'));
  const marketCounts=r.stats.slice(0,7).map(s=>s.n/r.seasons);
  assert.equal(marketCounts.reduce((a,b)=>a+b,0),12000);
  shareRows.push([round+1,...marketCounts.map(n=>n/12000)]);
  for(let k=0;k<7;k++){
    const s=r.cohorts.required[k];assert.ok(s.wins<=s.n);
    countRows.push([round+1,names[k],marketCounts[k],r.seasons,s.n,s.wins]);
  }
}
for(const file of ['boundary','refined-candidate','perturb-higher-confirmation','initial-candidate']){
  const r=JSON.parse(await readFile(`${folder}/${file}.json`,'utf8'));
  const grinder=100*r.stats[1].n/(r.config.population*r.seasons);
  const networker=100*r.stats[2].n/(r.config.population*r.seasons);
  for(let k=0;k<7;k++){
    const s=r.cohorts.required[k];
    if(report.active.includes(k))rateRows.push([grinder,names[k],s.n?s.wins/s.n:null,s.wins,s.n,r.seasons,networker]);
    countRows.push([`${grinder}% 刷題驗證`,names[k],r.stats[k].n/r.seasons,r.seasons,s.n,s.wins]);
  }
}
const colors=Object.fromEntries(names.map((name,k)=>[name,`var(--chart-${k+1})`]));
const shares={id:'evolution-shares',title:'前 75 輪：策略比例如何演化',description:'每季 12,000 人；海投固定 20%、作弊固定 1%。每輪 50 季，保留 0.25% 探索下限。第 46–57 輪放大更新步幅，其後恢復原步幅。',height:300,spec:{type:'stackedArea',x:'輪次',y:names,colors,xLabel:'策略更新輪次',yLabel:'市場占比',yDomain:[0,1],valueFormat:{style:'percent',maximumFractionDigits:1}},columns:['輪次',...names],rows:shareRows};
const rates={id:'evolution-rates',title:'大樣本校正：候選比例的勝率比較',description:'每個比例各驗證 1,000 季。社交王占比 = 79% − 刷題僧占比；其餘三種為 0%。折線連接實測點。',height:280,spec:{type:'line',x:'刷題占比',y:'勝率',series:'策略',colors,xLabel:'刷題僧占全市場比例（%）',yLabel:'需贊助者 26 週內接受 Offer',valueFormat:{style:'percent',maximumFractionDigits:2},tooltipFields:[{field:'錄用人次',label:'需贊助錄用人次'},{field:'樣本人次',label:'需贊助樣本人次'},{field:'季數',label:'招募季數'},{field:'社交占比',label:'社交王占比（%）'}]},columns:['刷題占比','策略','勝率','錄用人次','樣本人次','季數','社交占比'],rows:rateRows};
const safeJSON=value=>JSON.stringify(value).replaceAll('<','\\u003c');
let html=await readFile('experiments/evolution-chart.template.html','utf8');
html=html.replace('__SHARES_CONFIG__',safeJSON(shares)).replace('__RATES_CONFIG__',safeJSON(rates)).replace('__COUNT_ROWS__',safeJSON(countRows));
const path=process.argv[2];if(!path)throw Error('Provide an absolute visualization destination');
await writeFile(path,html);console.log(JSON.stringify({path,rounds:report.learning.rounds.length,rows:shareRows.length+rateRows.length,bytes:Buffer.byteLength(html)}));
