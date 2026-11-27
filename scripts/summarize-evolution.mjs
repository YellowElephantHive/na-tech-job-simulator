import {readFile,writeFile,copyFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const folder='outputs/evolution-2026-11-26',path='docs/benchmarks/evolution-2026-11-26.json';
const report=JSON.parse(await readFile(path,'utf8'));
if(!report.refined){
  report.refined=report.final;
  await copyFile(folder+'/final.json',folder+'/refined-candidate.json');
}
report.final=report.boundary;
await copyFile(folder+'/boundary.json',folder+'/final.json');
const p=report.probes,checks=[p.invasion,p.lower,p.higher,p.initialCandidate,p.higherConfirmation,report.refined,p.refinedInvasion,report.boundary,p.boundaryInvasion];
const base=report.learning.specification.config;
for(const result of checks){
  for(const [key,value] of Object.entries(base))if(!['seasons','seed','mixture'].includes(key))assert.deepEqual(result.config[key],value,key);
  assert.equal(result.stats.reduce((n,s)=>n+s.n,0),1200*result.config.seasons);
}
const inv=p.boundaryInvasion.stats,resident=inv[2];
report.assessment={
  displayedShares:[20,0,79,0,0,1,0],
  totalSeasons:report.learning.rounds.reduce((n,r)=>n+r.seasons,0)+checks.reduce((n,r)=>n+r.config.seasons,0),
  allInvaderPointEstimatesBelowResident:[1,3,4,6].every(k=>inv[k].winRate<resident.winRate),
  grinderMinusResidentPp:100*(inv[1].winRate-resident.winRate),
  grinder95IntervalsOverlap:inv[1].winRate+inv[1].ci>=resident.winRate-resident.ci&&inv[1].winRate-inv[1].ci<=resident.winRate+resident.ci,
  interpretation:'The tested dynamics and fitness comparisons favor a networker-dominated boundary. A small persistent grinder share remains unresolved; no unique exact equilibrium is claimed.'
};
await writeFile(path,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({assessment:report.assessment,final:report.final.stats.filter(s=>s.n),market:{avgHires:report.final.avgHires,avgHC:report.final.avgHC,fill:report.final.fill}}));
