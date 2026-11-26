import {STRATEGIES} from './engine.js';
export const pct=(x,d=1)=>`${(x*100).toFixed(d)}%`;
export const fmt=x=>new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(x);
export const ENERGY_COLORS=['#7b91ad','#e3b24d','#de7d99','#54bba2'];
export function avatar(k,extra=''){
  const s=STRATEGIES[k];k=[0,1,2,3,4,5,6,3,4,1,0,2][k];const c=s.color,skin=['#e8bb94','#dfac80','#b77c5f','#d3a484','#c58e66','#e6b794','#a66d54'][k];
  const hair=['#35304e','#363d38','#3d2b32','#293b45','#283e38','#38313a','#344036'][k];
  const accessories=[
    '<path d="M35 16V8m-4 0h8" stroke="#b5acf9" stroke-width="3"/><circle cx="35" cy="7" r="3" fill="#c2ee81"/><rect x="20" y="24" width="31" height="7" rx="3" fill="#555174"/>',
    '<path d="M19 25q16-11 33 0v5H19z" fill="#f0c862"/><path d="m50 28 8 9-6 3-4-11" fill="#e3a735"/>',
    '<path d="M18 27q0-17 16-17 19 0 19 24l-8-11q-13 8-27 4" fill="#493035"/><path d="M17 30v19l8 3-3-25" fill="#493035"/>',
    '<path d="M20 31h12m7 0h12m-19 0h7" stroke="#324f60" stroke-width="2"/><rect x="20" y="28" width="13" height="9" rx="3" fill="none" stroke="#314c60" stroke-width="2"/><rect x="38" y="28" width="13" height="9" rx="3" fill="none" stroke="#314c60" stroke-width="2"/>',
    '<path d="M18 25q0-14 17-14 17 0 17 14z" fill="#267a66"/><path d="M17 25h40" stroke="#74dbb5" stroke-width="5" stroke-linecap="round"/><path d="m33 18 3-3 3 3-3 3z" fill="#b4f2d5"/>',
    '<rect x="18" y="26" width="36" height="12" rx="5" fill="#453a48"/><path d="m22 32 9-3m6 6 12-6" stroke="#eeac70" stroke-width="2"/><circle cx="51" cy="44" r="3" fill="#d88d58"/>',
    '<path d="M18 24q0-15 17-15 17 0 17 15" fill="#768b4d"/><rect x="16" y="21" width="38" height="8" rx="4" fill="#adc47c"/><path d="M27 13v8m8-9v9m8-8v8" stroke="#8ba35c" stroke-width="2"/>',
  ];
  return `<svg class="avatar ${extra}" viewBox="0 0 72 82" role="img" aria-label="${s.name}"><ellipse class="avatar-shadow" cx="36" cy="77" rx="23" ry="4" fill="${c}"/><circle cx="36" cy="38" r="30" fill="${c}" opacity=".08"/><path d="M25 64v10m22-10v10" stroke="#a3b3b0" stroke-width="8" stroke-linecap="round"/><path d="M24 74h-5m28 0h5" stroke="#526167" stroke-width="7" stroke-linecap="round"/><path d="M21 53q15-12 30 0l4 13H17z" fill="${c}"/><path d="M23 52 16 63m33-11 7 11" stroke="${c}" stroke-width="8" stroke-linecap="round"/><rect x="31" y="42" width="10" height="10" rx="4" fill="${skin}"/><rect x="20" y="17" width="32" height="31" rx="13" fill="${skin}"/><circle cx="20" cy="34" r="4" fill="${skin}"/><circle cx="52" cy="34" r="4" fill="${skin}"/><path d="M19 27q-1-15 17-15 18 0 17 16l-7-5-4-5q-6 9-23 9" fill="${hair}"/><path d="M28 32v2m15-2v2" stroke="#302f32" stroke-width="2.5" stroke-linecap="round"/><path d="M32 40q4 3 8-1" stroke="#875a4c" stroke-width="1.5" stroke-linecap="round" fill="none"/>${accessories[k]}${k===2?'<rect x="48" y="55" width="13" height="13" rx="3" fill="#ede1d4"/><path d="M61 58h3v6h-3" fill="none" stroke="#ede1d4" stroke-width="2"/><path d="M53 51q-3-3 0-6" fill="none" stroke="#9aaeb0" stroke-width="1.5"/>':k===4?'<rect x="21" y="53" width="30" height="17" rx="2" fill="#283d40"/><path d="m32 58-4 3 4 3m9-6 4 3-4 3" fill="none" stroke="#74dbb5" stroke-width="1.5"/>':k===3?'<rect x="47" y="53" width="12" height="17" rx="2" fill="#e4d9bf"/><path d="M50 58h6m-6 4h5" stroke="#77a7bc"/>':`<path d="m32 55 4 4 4-4" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`}</svg>`;
}
export function legend(ids=STRATEGIES.map(s=>s.id)){return ids.map(k=>STRATEGIES[k]).map(s=>`<span class="legend-item"><i style="background:${s.color}"></i>${s.short}</span>`).join('');}
export function lineChart(series,labels,{height=235,yLabel='Offer 勝率',maxY=null}={}){
  const W=920,H=height,L=49,R=18,T=17,B=34,iw=W-L-R,ih=H-T-B;
  const maximum=maxY??Math.max(.2,Math.ceil(Math.max(...series.flatMap(s=>s.values))/.1)*.1),n=labels.length;
  const x=i=>L+i*iw/Math.max(1,n-1),y=v=>T+ih*(1-v/maximum);
  let svg=`<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${yLabel}趨勢圖"><title>${yLabel}；各策略數值可於結果匯出取得。</title>`;
  for(let i=0;i<=4;i++){const v=i*maximum/4;svg+=`<line x1="${L}" y1="${y(v)}" x2="${W-R}" y2="${y(v)}" stroke="#354146" stroke-dasharray="3 5"/><text x="${L-12}" y="${y(v)+4}" text-anchor="end">${pct(v,0)}</text>`;}
  labels.forEach((label,i)=>{if(n<=8||i===0||i===n-1||i%2===1)svg+=`<text x="${x(i)}" y="${H-7}" text-anchor="middle">${label}</text>`;});
  for(const s of series){svg+=`<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${s.values.map((v,i)=>`${x(i)},${y(v)}`).join(' ')}"/>`;s.values.forEach((v,i)=>{svg+=`<circle cx="${x(i)}" cy="${y(v)}" r="${n>8?2:4}" fill="${s.color}" stroke="#1b2327" stroke-width="1.5"><title>${s.name} · ${labels[i]}：${pct(v)}</title></circle>`;});}
  return svg+'</svg>';
}
export const SOURCES=[
  ['Spence · 1973 · QJE','Job Market Signaling','https://academic.oup.com/qje/article-abstract/87/3/355/1909092','企業觀察履歷與其他訊號，推測不可直接觀察的能力。對應履歷訊號與背景權重。'],
  ['He & Magnac · 2022 · Economic Journal','Application Costs and Congestion in Matching Markets','https://www.tse-fr.eu/fr/publications/article/application-costs-and-congestion-matching-markets','申請成本與市場擁塞存在取捨。對應公開池與有限審閱容量。'],
  ['Coles, Kushnir & Niederle · 2013 · AEJ: Micro','Preference Signaling in Matching Markets','https://www.aeaweb.org/articles?id=10.1257/mic.5.2.99','偏好訊號影響配對；對應有限額度的直接聯繫與偏好表達。'],
  ['Burks et al. · 2015 · QJE','The Value of Hiring through Employee Referrals','https://doi.org/10.1093/qje/qjv010','內推提供資訊並影響錄用與接受 Offer。對應內推快速通道。'],
  ['Li, Raymond & Bergman · 2026 · REStud','Hiring as Exploration','https://academic.oup.com/restud/article/93/2/1200/8160842','探索能擴大企業看見的人才範圍。遊戲用作品集加權簡化這個機制。'],
  ['Wiles, Munyikwa & Horton · 2025 · Management Science','Algorithmic Writing Assistance on Jobseekers’ Resumes Increases Hires','https://pubsonline.informs.org/doi/abs/10.1287/mnsc.2024.04528','非生成式履歷文字協助讓獲聘頻率增加 8%。這項研究支持寫作協助的效益；遊戲中的訊號衰減是另外設定的機制。'],
  ['Wiles & Horton · 2026 · 工作論文','More, but Worse: The Marketplace Effects of AI-Generated Job Posts','https://www.emmawiles.com/storage/jobot.pdf','2026 年 9 月版本研究雇主的 AI 職缺文案：刊登增加、文字更同質化，但配對量沒有可辨識的增加。'],
  ['Pallais · 2014 · AER','Inefficient Hiring in Entry-Level Labor Markets','https://www.aeaweb.org/articles?id=10.1257/aer.104.11.3565','初階工作會產生可供其他雇主使用的能力資訊，企業可能因此僱用過少的新手。'],
  ['Brynjolfsson, Li & Raymond · 2025 · QJE','Generative AI at Work','https://academic.oup.com/qje/article/140/2/889/7990658','研究客服場域的生成式 AI 輔助與生產力，提供 AI 改變工作任務的背景。'],
  ['Brynjolfsson, Chandar & Chen · 2026 年 8 月修訂','Canaries in the Coal Mine?','https://digitaleconomy.stanford.edu/publication/canaries-in-the-coal-mine-six-facts-about-the-recent-employment-effects-of-artificial-intelligence/','19% 指 ADP 樣本中 22–25 歲、高 AI 暴露職業的相對就業差距。遊戲把初階 HC 縮減設為可調參數。'],
];
export function methodology(){return `
  <p>這是一個依規格書製作的策略沙盒：保留原始七種打法，另提供五種固定混合打法。先看 Offer 勝率，再用漏斗、純種賽和敏感度掃描，找出勝負的原因。</p>
  <h3>不變的比賽規則</h3><p>每季 16 週。原始基準是 700 人競爭 150 個企業職缺、七種策略各 100 人；擴充模式可增加到 12,000 人、12 種策略，並自訂各策略權重。每週精力 100 點，依角色固定分配。能力從截斷常態 N(0.5, 0.15²) 抽樣；背景從截斷常態 N(0.5, 0.2²) 抽樣，所有策略使用相同分布。</p>
  <ol><li><strong>投遞與 ATS：</strong>先檢查簽證。公開池隨機抽取最多 C 份，因此每份被看到的機率是 min(1, C/N)；內推另走 85% 可見度快速通道。</li><li><strong>OA：</strong>0.5 × 能力 + 0.5 × 刷題準備 + 作弊加成 + 隨機擾動。作弊被偵測會封鎖該公司。</li><li><strong>Onsite：</strong>0.55 × 能力 + 0.25 × 刷題準備 + 0.20 × 溝通與作品 + 0.3 × 作弊加成 + 隨機擾動。</li><li><strong>Offer：</strong>企業按面試分數排序發出有限名額。候選人接受最高 Tier；釋出的名額繼續發給候補。上岸者退出本季後續求職。</li></ol>
  <h3>擴充市場與五種新打法</h3><p>「職缺同步增加」依人數 / 700 等比例增加三層公司數，每家 HC 與審閱容量保持原規則；關閉時維持 150 家、原始 250 HC。各類公司數四捨五入為整數。策略權重按比例換算人數，尾數採最大餘數法分配，因此總人數保持精確。</p><p>混合賽與敏感度掃描使用選定的 7 或 12 種策略與自訂比例；市場生態沿用原規格的五組純種／90–10 入侵對照，套用所選總人數。</p><ul>${STRATEGIES.slice(7).map(s=>`<li><strong>${s.name}</strong>：精力 ${s.energy.join(' / ')}（投遞／刷題／內推／作品），每週最多 ${s.apps} 份。${s.desc}</li>`).join('')}</ul><p>作品刷題派與人脈建構者沿用建構者的前六週延遲，成長速度依作品點數縮放。AI 協作精投派只加快投遞與包裝，不套用作弊加成或偵測。新增策略仍採固定分配，沒有自行學習或中途換打法。</p><h3>主排行與效用</h3><p>主排行永遠用 16 週內拿到至少一份 Offer 的比例。95% 區間以「獨立招募季」為單位計算標準誤。ATS 通過率 = ATS 通過件數 / 全部投遞件數；面試轉換率 = 接受 Offer 人數 / Onsite 次數；上岸週數只統計成功者。</p><div class="formula">效用 = 100 × 有 Offer + Tier 獎勵 − 0.2 × 疲勞 − 15 × 求職週數 / 16 − 80 × 被偵測次數</div><p>BigTech 獎勵 30、Tier-2 獎勵 15，其餘為 0。失敗者的求職週數記 16。角色卡可開啟效用觀察，不改主排行。</p>
  <details><summary>規格未指定的係數與實作選擇</summary>
  <p>以下補值讓規則可直接執行；模型勝率描述這組規則下的表現。</p>
  <ul><li>25 家 BigTech × 3 HC、50 家 Tier-2 × 2 HC、75 家中小型企業 × 1 HC，原始總 HC = 250；放大模式同步增加公司數。65% 職缺隨機屬 Junior，其名額各自依 AI 縮減率移除；其餘為 Mid/Senior。本版不另設年資資格篩選。</li><li>簽證支援按「公司／季」抽樣一次；三層預設率為 90%、65%、18%。幽靈職缺預設 6%，接受申請但不錄用，仍列入公布 HC 的填補率分母。</li><li>每週審閱基準 C = 12，依 Tier 乘 1.5、1、0.75。內推與公開池各自計算。公開池超過 2C，下一週履歷門檻提高 0.012，最多加 0.16。</li><li>履歷分數 = 0.45 × 背景 + 0.32 × (1 − AI 滲透率) × 包裝 + 0.24 × 內推品質 + 0.35 × 探索型 ATS × 作品 + N(0, 0.1²)。三層初始門檻為 0.35、0.31、0.27。</li><li>OA 門檻為 0.56、0.50、0.44；Onsite 門檻為 0.60、0.54、0.47。各自擾動標準差為 0.12、0.11。作弊加成 Δ = 0.28；預設 OA 偵測率 15%、Onsite 50%。</li><li>刷題準備 = min(1, 0.12 + 0.006 × 刷題點數 + 0.012 × 週數 × 刷題點數 / 40)。建構者作品值在第 4 週起每週成長 0.085，前 6 週減半；其他角色依作品點數緩慢成長，腳本與作弊工具僅計 15% 為作品。</li><li>溝通與作品 = min(1, 0.2 + 0.007 × 內推點數 + 0.5 × 作品)。內推代幣平均每 10 點 Networking 產生 1 枚／週；狙擊手直接聯繫主管，額外獲得 1 枚同等訊號代幣。內推品質固定為 0.85。</li><li>三層投遞權重依角色固定：海投 58/32/10；刷題 45/40/15；內推 35/45/20；狙擊 25/50/25；開源 20/40/40；作弊 45/40/15；保守 2/18/80（%）。保守派投遞上限補為 20 份／週。</li><li>同公司每週最多投一次，進行中的面試不重複投；被拒後下週可再投，額滿與被封鎖公司除外。因此實際投遞可能低於角色上限。抽樣嘗試最多為上限的 3 倍。</li><li>ATS→OA→Onsite 每段跨一週，最早第 3 週有 Offer；第 16 週仍未完成的流程不計成功。被偵測只封鎖本季該公司；各季獨立重設。</li><li>每週疲勞增加 max(0, 100 + 8 × 當週排入 OA／Onsite 的次數 + 0.08 × 投遞數 − 110)，只影響效用。這版探索型 ATS 使用作品加權，沒有實作 UCB 學習更新。</li></ul></details>
  <h3>三組標準實驗</h3><p><strong>混合錦標賽：</strong>七策略各 100 人。<strong>市場生態：</strong>700 人全員海投、全員狙擊、全員開源；另跑 630 海投 + 70 內推，以及 630 海投 + 70 開源。<strong>敏感度：</strong>分別掃描 AI 職缺縮減 0–50%、探索 ATS 0–60%、Onsite 偵測 10–80%，以及簽證無／有。</p><p>每個情境使用同一組種子索引、獨立重建市場。相同版本、種子與參數會重現結果。</p>
  <h3>文獻與遊戲的連結</h3><p>文獻提供機制靈感；各篇研究的對象與對應機制如下。已核對題名與版本。</p>${SOURCES.map(([author,title,url,desc])=>`<div class="source-entry"><a href="${url}" target="_blank" rel="noopener">${author}<br>${title}</a><p>${desc}</p></div>`).join('')}
  <p>原始規格中的「每職缺 242 份申請」未用作參數校準；本版的申請量由參賽策略自行產生。</p>`;}
