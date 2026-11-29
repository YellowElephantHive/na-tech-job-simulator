# 瀏覽器多核心 CPU：運作與數值驗證

[English](#english) · [回 README](../README.md)

介面／套件 v1.7.0，模型仍為 v1.4.0。2026-11-28 的改動只更換瀏覽器排程與進度介面，`engine.js`、實驗情境、公式、預設參數及保存基準不變。本機 Metal／CPU 後端也不變。

## 怎麼並行，為什麼不改變結果

- 每個 worker 計算一個完整招募季。同一季的參賽者仍在同一市場競爭，沒有把不同策略拆到不同市場。
- 各季沿用原本的 seed 與季編號，worker 編號不參與亂數種子。改成 1、2、4 個 worker 不會抽到不同的市場。
- 即使第 3 季先算完，也等第 1、2 季到齊後，依原本季序彙總。如此避免浮點加總順序改變信賴區間、平均值或效用。
- 混合賽仍保存第 1 季的完整回放；生態與掃描沿用原本不保存回放的行為。
- 等待彙總的結果有上限，避免慢季讓後續結果無限堆積。停止、失敗或完成時，整個 worker pool 都會終止。

預設並行數是 `min(4, max(1, min(8, hardwareConcurrency - 1)))`。左側允許在裝置上限內選 1–8 個 workers；這是瀏覽器工作執行緒數，實際由作業系統排程。GitHub Pages 提供靜態網站，計算使用訪客裝置的 CPU。

## 實際驗證

以未改動的 `dist/worker.js` 為對照，在真實 Chromium 158 與 Safari 27.3 中，逐一執行以下設定，並比較新排程的 1／2／4 workers：

| 情境 | 每情境季數 | 要確認的邊界 |
| --- | ---: | --- |
| 700 人、7 策略、16 週 | 7 | seed 0、舊版快速流程、無需贊助、內推無上限 |
| 12,000 人、12 策略、26 週 | 8 | 大型混合市場、完整人物回放 |
| 700 人、稀疏策略比例 | 4 | 全員需贊助、seed 4294967295、零權重策略 |
| 5 組市場生態 | 2 | 純種賽與比例入侵 |
| 6 點 AI 初階縮減掃描 | 2 | 多情境結果歸屬與總季數 |
| 5 點需贊助比例掃描 | 2 | 兩群分母與共用市場 |
| 3 點內推容量掃描 | 2 | 10／25／50% 公司容量 |

**兩個瀏覽器各 21 組，共 42 組同瀏覽器完整 JSON 逐位一致。** 比對只移除新增的 `execution` 資訊（引擎、worker 數、秒數、快取）；保留全體／兩群統計、每關漏斗、OA 邀請率、Offer 勝率、區間、逐週序列及完整回放。每組設定與 SHA-256 都保存在報告裡：

- [Chromium 原始報告](benchmarks/browser-workers-chromium-2026-11-28.json)
- [Safari 原始報告](benchmarks/browser-workers-safari-2026-11-28.json)

每個瀏覽器另驗證「取消後換 seed 重跑」及「worker 模組載入失敗」：沒有舊結果滲入新實驗，且所有 workers 都被清理。Node 測試另外強制讓第 1 季延遲，確認亂序完成仍依季序彙總、緩衝數量有限。

比較的基準是**同一瀏覽器原本的單 worker**。Safari 與 Chromium 之間的完整雜湊並非全部相同，因此不把這份驗證宣稱為跨 JavaScript 引擎的逐位一致保證。報告中的耗時來自正確性檢查，並非控制其他背景工作的效能基準。

整體 `npm test` 共 69 項通過；保存結果檢查通過。另在實際介面確認 1→4 workers 重算、切換中英文、掃描期間切換頁籤仍標示正在跑的模式、取消重跑、五組生態結果、26 週回放與第 700 人查找。

實際匯出的 700 人 × 10 季 × 26 週、12 策略 JSON 與直接執行 Node 引擎比較：**全部彙總統計及回放每週狀態完全相同**。26 個人物能力／背景值存在浮點末位差異，最大絕對差為 `1.1102230246251565e-16`；其餘欄位完全相同。[逐欄比較報告](benchmarks/browser-ui-export-2026-11-28.json)。可用 `node scripts/verify-browser-export.mjs <匯出的混合賽.json>` 重現；此跨引擎檢查只允許人物初始能力／背景有至多 `1e-12` 的誤差，所有結果統計、決策及回放狀態都要求完全一致。同瀏覽器 worker 測試則完全不使用容差。

## 自己重跑驗證

在專案根目錄：

```sh
npm test
node scripts/validate-results.mjs
python3 -m http.server 4175 --bind 127.0.0.1
```

用要測試的瀏覽器開啟 `http://127.0.0.1:4175/tests/browser/verify.html`，按 **Run browser verification**。完成後應顯示 `PASS: 21 exact comparisons + 2 lifecycle checks`，再下載報告。這個頁面會真的重算，不使用保存結果；最後故意載入不存在的 worker，以測試失敗清理，因此該請求的 404 是預期行為。終端機需保持執行。

## English

UI/package v1.7.0 keeps model v1.4.0 unchanged. The browser pool runs whole independent seasons with the original seed and season index. All candidates within a season still compete in one shared market. Results are accumulated in original season order, even when workers finish out of order. Replay still comes from season zero. Completion, cancellation and errors terminate the entire pool; the scheduling window bounds buffered results.

The default is up to four workers, with a device-dependent limit of 1–8 and one reported logical CPU left available where possible. Computation uses the visitor’s CPU. The local CPU/Metal backend is unchanged.

**Chromium 158 and Safari 27.3 each passed 21 exact comparisons against the unchanged serial worker: seven configurations × 1/2/4 workers.** The matrix covers 700/12,000 participants, 7/12 strategies, 16/26 weeks, extreme seeds, no/all sponsorship, zero strategy weights, five ecology scenarios and three sensitivity sweeps. Only execution metadata is excluded; complete model results, both cohorts, funnels, rates, intervals, weekly series and full replay are compared. Full requests and SHA-256 hashes are in the two linked reports above.

Each browser also passed cancellation/restart and module-load failure cleanup. Node tests force out-of-order completion and verify bounded buffering. All 69 automated tests and saved-result checks passed. UI checks covered worker selection, bilingual progress, active-mode labels, cancellation, ecology, replay and export. A real 700-person, 10-season, 26-week UI JSON export matched direct Node output exactly for every aggregate and weekly replay state. There were 26 initial skill/pedigree differences, at most `1.1102230246251565e-16`; all other fields matched. See the [field-level report](benchmarks/browser-ui-export-2026-11-28.json). Reproduce with `node scripts/verify-browser-export.mjs <mixed-export.json>`; only initial skill/pedigree values allow a `1e-12` tolerance. Same-browser worker comparisons use no tolerance at all.

The exact-equality claim is **within each browser**. Cross-browser full hashes do not all match, so these reports do not claim bit-identical results across JavaScript engines. Recorded durations are correctness-run observations, not controlled performance benchmarks.

To reproduce, run the commands above from the repository root, open the local verification URL in each browser, click **Run browser verification**, and download its report. The final intentional missing-worker request should return 404; the test checks that the entire pool is cleaned up.
