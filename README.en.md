# NA-Tech Job Search Strategy Lab

**[繁體中文](README.md) · English (current)**

## 🎮 I made this for fun!

> [!IMPORTANT]
> This is a job-search simulator I built to play with. I wanted to put different strategies into the same market and see how the ranking changes when everyone competes.
>
> **If you want to interpret the results, look at the strategy ranking—but do not stop at offer success. Also check “OA invitations / all applications.” That number is really low.** Rankings describe relative performance under these rules and parameters; the percentages are not your personal hiring odds.

**[Open the simulator](https://YellowElephantHive.github.io/na-tech-job-simulator/)** · Use **中文 / English** at the top right. Switching preserves your settings and results.

## How I read this result

These are the **November 28, 2026 mixed baseline results for applicants who need employer sponsorship**, also loaded when the website first opens. All 12 strategies coexist again. The earlier evolution experiment ending at 79% Networker–Grinder is preserved separately as a historical comparison.

- **Offer success rate:** people in a strategy and cohort accepting at least one offer within 26 weeks / all participants in that strategy and cohort.
- **OA invitations / all applications:** OA invitations actually received / all applications from that same strategy and cohort. The denominator includes sponsorship-blocked applications. Invitations count when the positive reply arrives, not when OA is passed or onsite is reached. This measures application events; offer success measures people.

| Offer rank | Strategy | Market population share | 26-week offer success | OA invitations / all applications |
| ---: | --- | ---: | ---: | ---: |
| 1 | Networker–Grinder | 10% | 18.06% | 0.863% |
| 2 | Balanced Generalist | 10% | 11.24% | 0.628% |
| 3 | Builder–Grinder | 5% | 10.51% | 0.566% |
| 4 | LeetCode Grinder | 15% | 8.85% | 0.129% |
| 5 | Coffee-Chat Networker | 10% | 8.69% | 0.940% |
| 6 | Connected Builder | 2% | 8.15% | 0.926% |
| 7 | AI-Assisted Applicant | 4% | 7.99% | 0.306% |
| 8 | Targeted Craftsperson | 10% | 6.74% | 1.015% |
| 9 | Low-Congestion Strategist | 10% | 6.49% | 0.615% |
| 10 | Build-in-Public Hacker | 3% | 5.11% | 0.758% |
| 11 | Auto-Apply Spammer | 20% | 2.43% | 0.025% |
| 12 | Stealth AI Cheater | 1% | 0.55% | 0.092% |

What I find interesting: **networking + practice leads in this setup, but getting an interview invitation is still hard.** Per 1,000 applications in the saved run, Networker–Grinder received about 8.6 OA invitations, Grinder about 1.3, and Spammer about 0.25. Targeted Craftsperson has the highest invitation rate but not the highest offer success. Read both metrics to see whether a strategy struggles at the front of the funnel or later.

### Parameters behind those findings

| Parameter | Setting for this run |
| --- | --- |
| Model and experiment | v1.4.0; 12-strategy mixed tournament, population shares above |
| Population and repetitions | 12,000 participants per season × 1,000 independent seasons |
| Horizon and seed | 26 weeks; seed = 2026 |
| Cohort shown | Needs sponsorship; 10% of every strategy, totaling 1,200 people; 10,800 need no sponsorship |
| BigTech / Tier-2 / small-firm sponsorship support | 30% / 6% / 6% |
| Scale openings with population | On; 2,572 firm openings and 4,287 HC before junior reductions |
| AI résumé adoption; junior-HC reduction | 100%; 50% |
| Exploratory ATS; ghost / frozen openings | 45%; 10% |
| OA / onsite AI detection | 80% / 80% |
| Weekly review baseline | 15; actual tier capacities 23 / 15 / 11 |
| Referral capacity | Shared with public applications, capped at 25% per firm; 6 / 4 / 3 reviews per week |
| Weekly congestion threshold increase | 0.030 |
| Recruiting delays | Enabled; typical reply 2 weeks (draws 1–4), typical OA/onsite loop 3 weeks (2–4), base post-onsite decision 3 weeks (3–4) |
| Compute | Apple M3 Pro, Metal + 4 CPU workers |

The table uses `cohorts.required` from the [full demo result](dist/demo-baseline.json). Rates use aggregate counts across 1,000 seasons. See the [exact scenario JSON](docs/scenarios/mixed-baseline-2026-11-28.json) and [original report with intervals (Chinese)](docs/mixed-baseline-2026-11-28.md). This scenario differs from the generic Reset defaults. After changing the market or mixture, use the newly computed results.

With the local server running, reproduce this scenario:

```sh
node scripts/run-scenario.mjs docs/scenarios/mixed-baseline-2026-11-28.json
```

## Strategy settings

Every participant has **100 effort points per week**, fixed throughout a season. These are the actual model v1.4.0 settings in [STRATEGIES](dist/engine.js). **Application limits and population shares are different:** one controls each person’s behavior; the other controls how many people use it.

### Original 7 strategies

| Participant | Weekly effort (apply / practice / referrals / projects) and cap | Core approach & model mechanism | Main risks & failure modes |
| --- | --- | --- | --- |
| 1. Auto-Apply Spammer | **30 / 40 / 0 / 30**<br>Up to 120 applications/week | AI scripts and bulk résumé editing raise volume; only 15% of tool effort counts as portfolio work. | Volume creates congestion. Widespread AI weakens polish signals; invitations per application stay low. |
| 2. LeetCode Grinder | **15 / 75 / 5 / 5**<br>Up to 25 applications/week | Most effort goes to algorithms, OA and system-design preparation. | Little networking and résumé effort can leave strong preparation without an invitation. |
| 3. Coffee-Chat Networker | **10 / 25 / 55 / 10**<br>Up to 15 applications/week | Networking creates referral tokens, still subject to firm capacity and ATS scoring. | Less practice can bottleneck OA/onsite; overloaded referrals also face congestion. |
| 4. Targeted Craftsperson | **10 / 35 / 15 / 40**<br>Up to 8 applications/week | Role research, tailored résumés and manager outreach; one extra equivalent signal token per week. | Low volume makes outcomes sensitive to sampling, ghost openings and exhausted headcount. |
| 5. Build-in-Public Hacker | **10 / 25 / 15 / 50**<br>Up to 12 applications/week | Projects grow from week 4, at half effectiveness through week 6. Exploratory ATS weights projects. | Slow start; whether projects are noticed depends on ATS exploration. |
| 6. Stealth AI Cheater | **35 / 10 / 10 / 45**<br>Up to 80 applications/week | Tools add a test bonus. Detection cancels that firm’s process and blocks it for the season. | Detection loses the entire firm-level process; high detection makes shortcuts costly. |
| 7. Low-Congestion Strategist | **20 / 40 / 20 / 20**<br>Up to 20 applications/week | Targets small/non-tech firms with 80% of applications, reducing reliance on BigTech. | Low small-firm sponsorship support sharply narrows the accessible market. |

### Extended 12 strategies: the original 7 plus these 5

The first seven retain exactly the same allocations, caps and mechanisms. The extended mode adds five fixed hybrids.

| Participant | Weekly effort (apply / practice / referrals / projects) and cap | Core approach & model mechanism | Main risks & failure modes |
| --- | --- | --- | --- |
| 8. Balanced Generalist | **20 / 35 / 25 / 20**<br>Up to 25 applications/week | Balances applications, practice, networking and projects. | No strongest specialization; still constrained by capacity. |
| 9. Builder–Grinder | **10 / 50 / 10 / 30**<br>Up to 12 applications/week | Combines portfolio growth and more practice; inherits the builder’s early project delay. | Limited referrals and volume, plus an immature early portfolio, can bottleneck invitations. |
| 10. Networker–Grinder | **10 / 50 / 35 / 5**<br>Up to 15 applications/week | Combines practice and referrals. Its 35 networking points create tokens competing for shared capacity. | Tokens do not guarantee review. Popularity increases competition; project effort is low. |
| 11. AI-Assisted Applicant | **25 / 35 / 20 / 20**<br>Up to 40 applications/week | AI speeds application preparation while the candidate practices; no cheating bonus or detection. | Congestion and signal dilution remain; more applications do not guarantee invitations. |
| 12. Connected Builder | **10 / 25 / 35 / 30**<br>Up to 15 applications/week | Combines projects and networking to get work noticed; inherits the builder’s early project delay. | Less practice can bottleneck tests and interviews after getting attention. |

### Application-targeting weights for all 12

These are sampling weights for company tiers, not acceptance probabilities. Seven-strategy mode uses the first seven rows.

| Strategy | BigTech | Tier-2 | Small / non-tech |
| --- | ---: | ---: | ---: |
| Auto-Apply Spammer | 58% | 32% | 10% |
| LeetCode Grinder | 45% | 40% | 15% |
| Coffee-Chat Networker | 35% | 45% | 20% |
| Targeted Craftsperson | 25% | 50% | 25% |
| Build-in-Public Hacker | 20% | 40% | 40% |
| Stealth AI Cheater | 45% | 40% | 15% |
| Low-Congestion Strategist | 2% | 18% | 80% |
| Balanced Generalist | 25% | 45% | 30% |
| Builder–Grinder | 25% | 45% | 30% |
| Networker–Grinder | 40% | 40% | 20% |
| AI-Assisted Applicant | 30% | 45% | 25% |
| Connected Builder | 20% | 45% | 35% |

Weekly application counts are caps: at most one per firm per week, skipping pending processes, full firms and firms that blocked the candidate. Rejection permits applying again next week, so applications are not distinct companies. Every 10 networking points generates one referral token per week on average, still subject to firm limits. Sponsorship-blocked applications consume quota too.

## About the simulator

A discrete-time, agent-based simulator following the system specification. Seven original strategies and five hybrids compete with identical ability and background distributions. Choose 700–12,000 participants, custom weights, and 16, 20 or 26 weeks. People needing and not needing sponsorship compete in the same market.

UI/package **v1.7.0**; model **v1.4.0**. [Changelog](CHANGELOG.md) and [Git tracking rules](AGENTS.md) are maintained in Chinese. The historical local Metal milestone is tagged `v1.2.0-local-metal`.

## Play online

GitHub Pages runs the simulation in multiple CPU Web Workers, with no login or installation. It defaults to up to four concurrent seasons; the sidebar offers 1–8 workers depending on the device, leaving one reported logical CPU available where possible. Computation runs on the visitor’s device. The saved 1,000-season demo includes the full first-season replay. Start with 10 or 100 seasons when changing settings; large experiments are faster with local multicore/Metal execution. Both use the same model.

Language choice is remembered in this browser. Switching does not restart a run or change settings, results, selected cohort or strategy. Reloading the hosted site restores the demo; export JSON/CSV to save personal results. Exported model fields and the existing CSV schema stay stable across interface languages.

Pushes to `main` run tests, validate saved results and check JavaScript syntax before deploying `dist/`. Pull requests run checks only. Local caches, build outputs and `outputs/` are not uploaded. Historical byte-for-byte comparisons use Apple Silicon and Node.js 26.13.1 from `.nvmrc`. Floating-point last bits can differ across JavaScript engines and versions.

## Local Metal acceleration

Clone the repository and open its directory. Double-click `Start Local.command` on macOS, or run:

```sh
npm run local
```

Open <http://127.0.0.1:4180>. Keep the terminal running; Ctrl+C stops it. The service accepts local connections only. Node.js 20+ is required; Apple Silicon Macs with Command Line Tools can use Metal. No npm packages are needed.

Choose Metal GPU + multicore CPU or CPU only, with 1–8 workers. Metal generates random-number batches; CPU workers run applications, screening, interviews and matching. Small runs may cost more in GPU startup than they save.

If the backend disconnects, restart `Start Local.command` and run again. Settings are retained, incomplete results are not accepted as finished, and connection status refreshes on submission. The last complete mixed result is saved as `outputs/local-last-result.json` and restored locally. Identical runs use `outputs/local-cache/`; keys include source, version and compute settings.

First launch builds `local/build/metal-random.node` using Node headers and Apple Command Line Tools. Shaders compile at runtime. If Metal is unavailable, use local CPU. After changing Node or hardware, run `npm run build:metal -- --force`.

```sh
npm test
npm run test:local
npm run bench:local -- 20 2
```

Historical model-v1.1.0 measurements on M3 Pro (14 GPU cores, 18 GB RAM), 12,000 people × 20 seasons, two runs per setting without result-cache reuse:

| Compute | Mean time | Speedup over CPU × 1 |
| --- | ---: | ---: |
| CPU × 1 | 13.50 s | 1.00× |
| Metal + CPU × 1 | 10.75 s | 1.26× |
| CPU × 4 | 4.96 s | 2.72× |
| Metal + CPU × 4 | 4.35 s | 3.11× |

All four hashes matched. Most speedup came from season-level parallelism; Metal reduced four-worker time by about 12%. These are historical benchmarks, not timings for the current demo. [Recorded benchmark](docs/benchmarks/metal-m3-pro-2026-11-26.json)

For a browser-only local preview, with Node.js and Python 3:

```sh
npm run preview
```

Open <http://localhost:4173> and keep the terminal running; this local address stops working when the server stops. HTTP is required to load ES modules, workers and JSON files. Select one worker for a serial comparison.

## Experiments and controls

- **Mixed tournament:** 7 or 12 strategies with custom shares. Zero excludes a strategy; largest-remainder rounding preserves total population. Reset selects generic 12,000-person, 12-strategy equal shares; local startup restores the last result when available.
- **Market size:** 700, 1,400, 3,500, 7,000 or 12,000. Scaling increases firm counts; disabling it fixes 150 firms and 250 original HC. Junior reductions and ghost openings apply afterward.
- **Linked settings:** composition changes update automatically; weight edits debounce for 600 ms. Stop cancels queued or active work. Stale results are identified; incompatible population results stay hidden until updated.
- **Live recruiting:** complete first-season replay, including every participant, strategy filters, ID lookup and sponsorship markers.
- **Ecology:** three monocultures and two 90/10 invasions, with selected population and fixed scenario mixtures.
- **Sensitivity:** vary one parameter while holding others fixed, including sponsorship share and referral cap.
- **Repetitions:** 10, 100, 1,000 or 3,000 seasons per scenario, with a configurable seed.
- **Exports:** full JSON or UTF-8 CSV with settings and cohorts. Utility is optional; the main ranking remains binary offer success.

## Rules worth checking when reading results

**Shared referral capacity.** Referrals use at most 25% of each firm’s weekly reviews by default. Unused slots go to public applications; excess referrals are sampled, not queued. At review baseline 15, tier caps are 6/4/3. The uncapped legacy policy remains available. [Referral rules](docs/referral-capacity-model.md)

**Waiting and the horizon.** Replies, interviews and decisions are scheduled events. Pending candidates keep preparing and applying elsewhere. Waiting reserves no HC; a longer horizon adds no openings. Median success week counts only successful applicants, from the season’s start. An unfinished process is not an accepted offer. [Timing model](docs/recruiting-timing-model.md)

**Sponsorship.** Firm support and applicant sponsorship share are separate. Unsupported applications consume quota and are rejected; status otherwise changes neither skill nor interview scores. Both cohorts share capacity and HC. Generic defaults are 20% needing sponsorship and firm support of 90/65/18%; the demo uses the different settings above. [Mixed-cohort model](docs/mixed-visa-model.md)

**Offers.** Firms rank onsite scores when decisions are due. Candidates prefer higher tiers; released slots go to waitlisted candidates. Each person accepts at most one offer, and HC is not replenished. Ghost openings never hire.

**Uncertainty.** The 95% intervals use independent seasons, not an assumption that competitors within a season are independent. Scenarios reuse seed indices, but random paths may diverge.

The in-app **Rules & sources** dialog provides formulas, coefficients, mechanics and research links in both languages. Historical evolution and fixed-mixture cap comparisons stay separate from the current tournament. [Evolution report](docs/referral-evolution-2026-11-28.md)

## Browser numerical verification

The unchanged serial worker is the reference. Safari and Chromium each passed seven configurations × 1/2/4 workers: **42 exact full-output comparisons within the same browser**. These include both cohorts, funnels, OA invitation and Offer rates, confidence intervals, weekly series and every participant in the first-season replay. Tests also cover out-of-order completion, cancellation/restart and worker loading failures. [Parameters, SHA-256 reports and reproduction](docs/browser-workers.md#english)

## Reproduction and files

```sh
npm test
node scripts/validate-results.mjs
node scripts/run-scenario.mjs docs/scenarios/mixed-baseline-2026-11-28.json
```

The last command requires the local server. Tests cover determinism, headcount/population conservation, delays, sponsorship, referrals, allocation, composition, cohort statistics and replay. See the Chinese README for commands to regenerate older baseline families.

- `dist/engine.js`: shared simulation engine, model v1.4.0.
- `dist/app.js`, `dist/visuals.js`, `dist/result-data.js`: controls, charts, replay, cohorts and exports.
- `dist/i18n.js`, `dist/locale-en.js`, `dist/methodology-en.js`: bilingual display and English methodology.
- `dist/browser-runner.js`, `dist/browser-season-worker.js`: browser CPU pool with ordered season aggregation.
- `dist/worker.js`: unchanged serial reference; `dist/experiments.js`: shared experiment plans.
- `tests/browser/verify.html`: verification using real browser Workers.
- `local/`: HTTP service, multicore runner and native Metal generator.
- `dist/demo-baseline.json`: 12-strategy, 1,000-season, 26-week demo with full first-season replay.
- `dist/capped-baseline.json`: separate equal-share, 100-season, 16-week baseline.
- Other baseline JSON files preserve older models; rerunning uses the current engine.
- `.github/workflows/pages.yml`: automated checks and Pages deployment.

Simulations run on your device; the app does not submit job-search data. System fonts back up Google Fonts.

## Finally, if you want the math

The sections above cover playing the game and reading its results. For the formulas, why referrals also get congested, and how strategy shares change as people follow higher success rates, see **[Mathematical analysis and formulas](docs/mathematical-model.en.md)** ([繁體中文](docs/mathematical-model.md)).

<details>
<summary>Expand: what is in the appendix?</summary>

- Population and ability distributions, sponsorship eligibility and AI-related junior-HC reductions.
- How effort becomes practice, portfolio value, communication and referral tokens.
- Shared company review capacity, public/referral visibility, and ATS/OA/onsite scores.
- Recruiting delays, finite-HC matching, conversion denominators, successful-applicant medians and 95% intervals.
- Auxiliary utility, congestion externalities, AI signal dilution and hybrid complementarity.
- Strategy adaptation with spammer fixed at 20% and cheater at 1%, exploration floors, stopping rules and joint re-entry validation.

The appendix follows hiring model v1.4.0 and adaptation v2.0.0, with links to code, settings and original experiments.

</details>

---

![Fuck this job market.](docs/assets/job-market-neon.svg?v=2)
