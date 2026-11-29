import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STRATEGIES,EXPERIMENTS,SWEEPS} from '../dist/engine.js';
import {translateText} from '../dist/i18n.js';
import {methodologyEnglish} from '../dist/methodology-en.js';
import {SOURCES} from '../dist/visuals.js';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const cjk=/[\u3400-\u9fff]/u;
test('English covers static UI, strategy descriptions and accessibility labels',()=>{
  const html=read('dist/index.html');
  const strings=[...html.matchAll(/>([^<>]+)</g)].map(m=>m[1]).filter(s=>s.trim()!=='中文');
  strings.push(...STRATEGIES.flatMap(s=>[s.name,s.short,s.tagline,s.desc,s.name+'權重']));
  strings.push(...EXPERIMENTS.map(e=>e.label),...Object.values(SWEEPS).map(s=>s.name));
  for(const source of strings)assert.ok(!cjk.test(translateText(source,'en')),source);
  for(const s of STRATEGIES)assert.equal(translateText(s.name,'en'),s.en);
  for(const [,,url] of SOURCES)assert.ok(methodologyEnglish().includes(url),url);
  assert.ok(!cjk.test(methodologyEnglish()));
});
test('dynamic translation preserves numeric evidence and Chinese source strings',()=>{
  const strings=[
    '運算中 · 敏感度分析',
    '敏感度分析 · AI 初階 HC 縮減 0% · 共 6 個情境 · 已完成 9.6% · 575 / 6,000 季 · 約剩 200 秒',
    '瀏覽器 CPU · 4 並行',
    '12 種固定打法，12,000 人。改變市場組成，看看誰能把機會變成 Offer。',
    '大／中／小公司每週共 23／15／11 個處理名額，其中內推最多 6／4／3 份。25% 為模型起點，可用 10／25／50% 比較。',
    '回覆 1–4 週；面試流程 2–4 週；決策 3–4 週。各申請獨立抽樣。',
    '已載入 12,000 人、12 策略、1000 季結果',
    '12 策略混合 · 5 / 10 季 · 約剩 30 秒',
    'OA 邀請／全部投遞 0.025%',
    '需要贊助 120 人；95% 區間 ±0.2 pp',
    '精力 10/50/35/5 點',
    '正向回覆平均等待 2.2 週 · 成功那份申請至接受 Offer 平均 8.4 週',
    '從本季開始計時，僅統計期限內成功者。全體尚未達 50% 上岸（觀察 26 週）。',
    '領先均衡派 6.8 個百分點。拿到面試，也準備接住。',
    '十種可移動策略各從 7.9% 開始，依需贊助者勝率移動；海投固定 20%、作弊固定 1%。完成 40 輪、2,000 個學習招募季。',
    '橫軸為策略更新輪次，不是求職週數。曲線呈現每輪開始的比例；學習期間各保留 0.25% 探索人口，候選終點移除探索保底。下方為最後八輪平均與另行驗證的候選比例。',
    '候選與其他策略回歸測試合計 2,000 季；完全相同的模型、參數與 seed 沿用已驗證結果。本次新增計算 2,000 季。曲線是本次保存的演化實驗；左側執行按鈕仍會模擬目前比例的混合賽。',
  ];
  for(const source of strings){const translated=translateText(source,'en');assert.ok(!cjk.test(translated),translated);assert.deepEqual(translated.match(/[\d.,]+/g)?.filter(x=>/\d/.test(x)),source.match(/[\d.,]+/g)?.filter(x=>/\d/.test(x)),source);assert.equal(translateText(source,'zh-Hant'),source);}
});
test('both README strategy tables match all 12 engine allocations, limits and targets',()=>{
  for(const [file,en] of [['README.md',false],['README.en.md',true]]){
    const text=read(file);
    for(const s of STRATEGIES){
      const name=en?s.en:s.name;
      const row=text.split('\n').find(line=>line.startsWith(`| ${s.id+1}. ${name}`));
      assert.ok(row,`${file}: ${name}`);
      assert.ok(row.includes(`**${s.energy.join(' / ')}**`),row);
      assert.ok(row.includes(en?`Up to ${s.apps} applications/week`:`每週最多 ${s.apps} 份`),row);
      assert.ok(text.includes(`| ${name} | ${s.tiers.map(v=>`${Math.round(v*100)}%`).join(' | ')} |`),name);
    }
  }
});
test('both README rankings reproduce the saved sponsored-cohort result',()=>{
  const r=JSON.parse(read('dist/demo-baseline.json'));
  const scenario=JSON.parse(read('docs/scenarios/mixed-baseline-2026-11-28.json'));
  assert.deepEqual(r.config,scenario.config);
  for(const [file,en] of [['README.md',false],['README.en.md',true]]){
    const text=read(file);
    [...r.cohorts.required].sort((a,b)=>b.winRate-a.winRate).forEach((s,i)=>{
      const name=STRATEGIES[s.id][en?'en':'name'];
      const row=`| ${i+1} | ${name} | ${r.config.mixture[s.id]}% | ${(s.wins/s.n*100).toFixed(2)}% | ${(s.ats/s.applications*100).toFixed(3)}% |`;
      assert.ok(text.includes(row),`${file}: ${row}`);
    });
  }
});
