# Mathematical analysis and formulas

**[繁體中文](mathematical-model.md) · English (current) · [Back to README](../README.en.md)**

This appendix opens up the toy: how an application moves through the funnel, what happens when everyone adopts the same strategy, and how the displayed numbers are calculated. Start with the README for results; read this for the rules behind them.

It covers hiring model **v1.4.0** and **adaptation v2.0.0**, documented on **2026-11-28**. Hiring rules follow [engine.js](../dist/engine.js); population updates follow [evolution.mjs](../experiments/evolution.mjs). Coefficients below are the game's current settings; the analysis is derived from those rules. This documentation update changes no formulas and reruns no experiments.

## 1. Notation and one market

| Symbol | Meaning |
| --- | --- |
| $`i,j,k,g,t,w`$ | Applicant, firm, strategy, sponsorship cohort, independent season, week within a season |
| $`N,T,H`$ | Population per season, repeated seasons, observation horizon |
| $`x_k,N_k`$ | Strategy weight and allocated integer population |
| $`e_k=(a_k,b_k,n_k,p_k)`$ | Application / practice / networking / portfolio effort, totaling 100 |
| $`A_k`$ | Weekly application cap per person, separate from population share |
| $`\theta_i,\pi_i`$ | True skill and background signal |
| $`V_i,S_j`$ | Applicant needs sponsorship; firm supports it this season |
| $`C_j,K_j(w)`$ | Weekly review capacity and remaining headcount in week $`w`$ |
| $`\rho,\delta,\eta,\alpha`$ | AI résumé adoption, junior-HC reduction, exploratory ATS share, referral-cap share |

Strategy IDs here are the code's **0–11**; the README numbers participants **1–12**. Original mode uses $`k=0,\ldots,6`$ ; expanded mode adds $`k=7,\ldots,11`$ . [All strategy allocations, application caps and tier weights](../README.en.md)

Population allocation starts with $`N x_k/\sum_\ell x_\ell`$ , floors each count, then assigns remaining people by largest fractional remainder. Sponsorship counts also use largest remainders, totaling exactly $`\mathrm{round}(N\,v)`$ , where $`v`$ is `visaShare`. Status is shuffled within each strategy.

With $`\mathrm{clip}(z)=\min(1,\max(0,z))`$ :

```math
\theta_i=\mathrm{clip}(0.5+0.15Z_i),\qquad
\pi_i=\mathrm{clip}(0.5+0.20Z'_i),\qquad Z_i,Z'_i\sim\mathcal N(0,1).
```

The implementation clips out-of-range draws to 0 or 1, creating boundary point masses; it does not repeatedly resample a truncated normal. Every strategy uses the same distributions. Sponsorship status changes neither ability nor background. The model has no additional skill distributions by occupation, experience level or international-student status.

## 2. Openings, junior reductions and finite headcount

The original tier counts are $`(25,50,75)`$ firms with $`(3,2,1)`$ HC per firm. With opening scaling enabled, $`f=N/700`$ ; otherwise $`f=1`$ :

```math
J_\tau=\max(1,\mathrm{round}(f\,j_\tau)),\qquad
K_{\mathrm{base}}=\sum_{\tau=0}^{2}J_\tau h_\tau.
```

Each firm is marked junior with probability 65%: $`D_j\sim\mathrm{Bernoulli}(0.65)`$ . Each original slot at a junior firm is independently removed with probability $`\delta`$ :

```math
K_j(0)=
\begin{cases}
h_{\tau(j)},&D_j=0,\\
\mathrm{Binomial}(h_{\tau(j)},1-\delta),&D_j=1.
\end{cases}
```

Under these market-generation rules:

```math
\mathbb E[K_{\mathrm{published}}]=(1-0.65\delta)K_{\mathrm{base}},\qquad
\mathbb E[K_{\mathrm{active}}]=(1-\gamma)(1-0.65\delta)K_{\mathrm{base}},
```

where $`\gamma`$ is the ghost/frozen-opening share. Ghost firms remain in published HC but never hire. Junior status affects headcount reduction only; there is no candidate experience-eligibility filter.

Each person accepts at most one offer; hiring reduces a firm's remaining HC. Extending the horizon to 26 weeks adds no slots:

```math
\sum_i Y_i\leq \min(N,K_{\mathrm{active}}),\qquad
Y_i=\mathbf 1\{\text{offer accepted by week }H\}.
```

Individual strategy and market outcomes can diverge: better competition does not automatically create more headcount.

## 3. How effort becomes preparation and signals

Effort allocations stay fixed each week. Practice preparation is:

```math
B_k(w)=\mathrm{clip}\left(0.12+0.006b_k+0.012w\,\frac{b_k}{40}\right).
```

For Build-in-Public Hacker, Builder–Grinder and Connected Builder ( $`k\in\{4,8,11\}`$ ), portfolio value is:

```math
P_k(w)=\mathrm{clip}\left(0.08+0.085\max(0,w-3)\frac{p_k}{50}\right)d(w),
\qquad
d(w)=\begin{cases}0.5,&w\leq6,\\1,&w>6.\end{cases}
```

For other strategies:

```math
P_k(w)=\mathrm{clip}\left(\frac{p_k}{100}(0.6+0.04w)\right)m_k,\qquad
m_k=\begin{cases}0.15,&k\in\{0,5,10\},\\1,&\text{otherwise}.\end{cases}
```

Combined communication/portfolio value and fixed résumé-polish scores are:

```math
M_k(w)=\mathrm{clip}(0.2+0.007n_k+0.5P_k(w)).
```

```math
(L_0,\ldots,L_{11})=(0.98,0.30,0.45,0.95,0.50,0.95,0.55,0.65,0.50,0.45,0.90,0.50).
```

Weekly referral tokens are:

```math
Q_{i,w}=\left\lfloor\frac{n_k}{10}\right\rfloor+
\mathrm{Bernoulli}\left(\frac{n_k\bmod10}{10}\right)+\mathbf 1\{k=3\}.
```

Tokens do not carry over. They are consumed only after sponsorship eligibility passes, by the first eligible applications sent. Targeted Craftsperson's extra token represents direct manager outreach; there is no separate contact network or random arrival process for outreach opportunities.

An applicant sends at most $`A_k`$ applications per week, at most once to each firm that week, with up to $`3A_k`$ sampling attempts. Full firms, blacklists and pending applications are skipped, so actual volume may be lower. Rejected applicants can try again next week: application counts are not unique-company counts. Caps come directly from the strategy table rather than being calculated from $`a_k`$ .

## 4. Sponsorship eligibility and a shared market

Firm support is drawn once per season using its tier rate: $`S_j\sim\mathrm{Bernoulli}(s_{\tau(j)})`$ . Eligibility is:

```math
E_{ij}=1-V_i(1-S_j).
```

Only someone needing sponsorship at an unsupported firm is blocked. The application is counted before this check and still consumes quota. Both cohorts share reviews, interviews and HC; sponsoring firms can also hire people who do not need sponsorship. Applicant `visaShare` and firm support rates are separate parameters.

## 5. Both public applications and referrals face congestion

Let $`c`$ be the weekly review baseline, with tier multipliers $`(1.5,1,0.75)`$ :

```math
C_j=\max(1,\mathrm{round}(c\,m_{\tau(j)})),\qquad
R_j=\min(C_j,\mathrm{round}(\alpha C_j)).
```

Let $`N^{\mathrm{ref}}_{j,w}`$ and $`N^{\mathrm{pub}}_{j,w}`$ be the sponsorship-eligible referral and public pools:

```math
q_{j,w}=\min(R_j,N^{\mathrm{ref}}_{j,w}),\qquad
u_{j,w}=\min(C_j-q_{j,w},N^{\mathrm{pub}}_{j,w}).
```

Each pool is sampled uniformly without replacement. A single application's probability of being reviewed is:

```math
p^{\mathrm{ref}}_{\mathrm{seen}}=
0.85\min\left(1,\frac{R_j}{N^{\mathrm{ref}}_{j,w}}\right),\qquad
p^{\mathrm{pub}}_{\mathrm{seen}}=
\min\left(1,\frac{C_j-q_{j,w}}{N^{\mathrm{pub}}_{j,w}}\right).
```

A zero denominator means that pool has no applications, so its per-application probability is not needed. Selected referrals still face an 85% visibility check; failures consume their allocated processing slots. Unused referral slots return to the public pool. Excess referrals are not processed, queued across weeks or redirected to the public pool. An empty public pool does not relax the referral cap.

The displayed scenario uses $`c=15,\alpha=0.25`$ , giving $`C=(23,15,11)`$ and $`R=(6,4,3)`$ . The 25% limit is a review quota, not a hiring rate or hiring quota.

Legacy `referralMode=0` gives public applications probability $`\min(1,C_j/N^{\mathrm{pub}})`$ and each referral an independent 0.85 visibility probability, without a shared company limit. It remains available as a historical comparison.

## 6. ATS, OA and onsite scores

Let $`I_{\mathrm{ref}}`$ indicate a referral application and $`X_j`$ an exploratory ATS (drawn with probability $`\eta`$ ). Once reviewed, the résumé score is:

```math
S^{\mathrm{resume}}_{ijw}
=0.45\pi_i+0.32(1-\rho)L_k+0.24(0.85I_{\mathrm{ref}})
+0.35X_jP_k(w)+\epsilon_1,\qquad \epsilon_1\sim\mathcal N(0,0.10^2).
```

Initial thresholds are $`b_{j,1}=(0.35,0.31,0.27)_{\tau(j)}`$ . Passing requires $`S^{\mathrm{resume}}_{ijw}\geq b_{j,w}`$ . A public pool above $`2C_j`$ increases next week's threshold:

```math
b_{j,w+1}=
\begin{cases}
\min(b_{j,1}+0.16,b_{j,w}+\iota),&N^{\mathrm{pub}}_{j,w}>2C_j,\\
b_{j,w},&\text{otherwise},
\end{cases}
```

Here $`\iota`$ is `inflation`. Thresholds do not fall when later demand shrinks. Referrals face the same threshold.

With $`\chi_i=\mathbf 1\{k=5\}`$ and cheating bonus $`\Delta=0.28`$ :

```math
S^{\mathrm{OA}}_{iw}=0.50\theta_i+0.50B_k(w)+\Delta\chi_i+\epsilon_2,
\qquad\epsilon_2\sim\mathcal N(0,0.12^2).
```

```math
S^{\mathrm{onsite}}_{iw}
=0.55\theta_i+0.25B_k(w)+0.20M_k(w)+0.3\Delta\chi_i+\epsilon_3,
\qquad\epsilon_3\sim\mathcal N(0,0.11^2).
```

OA thresholds by tier are $`(0.56,0.50,0.44)`$ ; onsite thresholds are $`(0.60,0.54,0.47)`$ . Scores use preparation and portfolio values at the event's actual due week; these continue growing during waits.

Before each stage's score is evaluated, cheaters face detection probability `detectOA` or `detectOnsite`. Detection cancels progress and blocks that firm for the rest of the season. Let $`\mu`$ denote the score without noise. Conditional on the current state and actually reaching the stage:

```math
p_{\mathrm{OA}}=(1-d_{\mathrm{OA}}\chi_i)
\left[1-\Phi\left(\frac{\tau_{\mathrm{OA}}-\mu_{\mathrm{OA}}}{0.12}\right)\right],
```

```math
p_{\mathrm{onsite}}=(1-d_{\mathrm{onsite}}\chi_i)
\left[1-\Phi\left(\frac{\tau_{\mathrm{onsite}}-\mu_{\mathrm{onsite}}}{0.11}\right)\right].
```

 $`\Phi`$ is the standard normal CDF. These are stage-passing probabilities; onsite-qualified candidates still compete for remaining headcount.

## 7. Recruiting time and offer matching

With delays enabled, $`r_0,i_0,o_0`$ are `responseWeeks`, `interviewWeeks` and `offerDelayWeeks` respectively:

```math
D_R=\max(1,r_0+Z_R),\quad
Z_R\in\{-1,0,1,2\},\quad
\Pr(Z_R)=(0.20,0.45,0.25,0.10).
```

```math
D_I=\max(2,i_0+Z_I),\quad
Z_I\in\{-1,0,1\},\quad
\Pr(Z_I)=(0.25,0.50,0.25).
```

```math
D_O=o_0+Z_O,\quad Z_O\in\{0,1\},\quad\Pr(Z_O)=(0.60,0.40).
```

Passing ATS schedules a response. It enters `ats` (the UI's “OA invitations”) only when the reply is due, the firm still has HC, and the candidate is still searching. OA occurs one week after invitation; onsite occurs $`D_I`$ weeks after invitation, followed by $`D_O`$ weeks to decision. A successful application completing this process has:

```math
w_{\mathrm{offer}}-w_{\mathrm{apply}}=D_R+D_I+D_O.
```

The demo uses $`(r_0,i_0,o_0)=(2,3,3)`$ : **6–12 elapsed weeks**, with an application in week 1 producing an accepted offer no earlier than week 7. Generic defaults use $`o_0=1`$ : 4–10 elapsed weeks, no earlier than week 5. Unfinished processes, processes at full firms and those superseded by another accepted offer are not successes. The model retains an OA stage; there is no no-OA interview branch.

Each week processes due decisions, onsite events, OAs and replies, then matches offers, then lets still-searching applicants submit new applications. Firms rank candidates ready for that week's decision by onsite score, breaking ties by applicant ID. Applicants prefer higher-tier firms, breaking same-tier ties by firm ID; released slots are offered to the next candidates. Decision waits reserve no HC. Accepted applicants leave the season's search.

Legacy `timingMode=0` performs ATS in the application week, OA the following week, and onsite/matching one week later.

## 8. How displayed statistics are calculated

For a strategy/cohort/season, let $`W_{kgt},N_{kgt},A_{kgt},I_{kgt},O_{kgt}`$ denote successful people, participant count, applications, received OA invitations and onsite events:

```math
\widehat p^{\mathrm{offer}}_{kg}=
\frac{\sum_tW_{kgt}}{\sum_tN_{kgt}},\qquad
\widehat p^{\mathrm{invite}}_{kg}=
\frac{\sum_tI_{kgt}}{\sum_tA_{kgt}},\qquad
\widehat p^{\mathrm{conversion}}_{kg}=
\frac{\sum_tW_{kgt}}{\sum_tO_{kgt}}.
```

The first denominator counts people; the others count events. All applications include sponsorship rejections. One person can have several OA/onsite events but accepts at most one offer. Funnel counts are per-season averages, and bar lengths use square-root scaling rather than a linear percentage scale.

Overall success weights cohorts by actual participant counts. With fixed cohort size each season, pooled success equals mean seasonal success. For $`q_t=W_{kgt}/N_{kgt}`$ , the 95% interval half-width is:

```math
\bar q=\frac1T\sum_tq_t,\qquad
s_q^2=\frac1{T-1}\sum_t(q_t-\bar q)^2,\qquad
h_{95}=1.96\sqrt{\frac{s_q^2}{T}}.
```

Independent seasons are the sampling units. Competitors within a season are not treated as independent Bernoulli trials. One season provides no interval; an empty cohort displays “—”. These intervals describe simulation sampling variation, not uncertainty about model assumptions.

Market fill is the mean of per-season ratios:

```math
\widehat F=\frac1T\sum_t\frac{\sum_{k,g}W_{kgt}}{K_{\mathrm{published},t}}.
```

A season with zero published HC has fill 0. This need not equal mean hires divided by mean HC because HC varies by season. Ghost headcount is included in the denominator.

Timing metrics are distinct:

- **Successful-applicant median week:** pool accepted-offer weeks across seasons and take the median, measured from season start. Null when nobody succeeds.
- **Population median week:** first week cumulative success across seasons reaches 50%; absent if it never does.
- **Mean reply wait:** average $`w_{\mathrm{invite}}-w_{\mathrm{apply}}`$ only for received invitations.
- **Mean successful-application duration:** average $`w_{\mathrm{offer}}-w_{\mathrm{apply}}`$ only for the accepted application.
- **Pending at horizon:** unsuccessful people with at least one valid pending event, counting each person once.

## 9. Auxiliary economic utility

Let $`d_{i,w}`$ be due OA/onsite events and $`a_{i,w}`$ actual applications that week. Fatigue accumulates for people still searching:

```math
B_i^{\mathrm{fatigue}}=\sum_{w:\,\text{still searching after weekly matching}}
\max(0,100+8d_{i,w}+0.08a_{i,w}-110).
```

Let $`T_i`$ be the accepted-offer week, or $`H`$ when unsuccessful, and $`D_i`$ the detection count:

```math
U_i=100Y_i+\mathrm{TierBonus}_i
-0.2B_i^{\mathrm{fatigue}}-15\frac{T_i}{16}-80D_i.
```

Tier bonuses are 30/15/0 for large/mid/small firms, and zero without an offer. Extending the horizon keeps the weekly cost at $`15/16`$ ; the denominator does not become $`H`$ . Fatigue affects utility only, not scores or application volume. The main ranking and this evolution experiment use offer success.

## 10. Reading the individual–market tradeoff from the formulas

### Why a single application's invitation probability can be low

Conditional on the current firm, pools, applicant attributes and strategy state, before accounting for scheduled replies that later become invalid, the probability of entering the reply queue is:

```math
p_{\mathrm{scheduled}}=
E_{ij}\,p_{\mathrm{seen}}
\left[1-\Phi\left(\frac{b_{j,w}-\mu_{\mathrm{resume}}}{0.10}\right)\right].
```

The factors are sponsorship eligibility, visibility and passing the reviewed résumé. Actually receiving the invitation also requires arrival within the horizon, remaining HC and no other accepted offer, so its probability is no greater.

### Both mass applications and referrals impose congestion

For an oversubscribed referral pool with fixed firm capacity:

```math
\frac{\partial p^{\mathrm{ref}}_{\mathrm{seen}}}{\partial N^{\mathrm{ref}}}
=-\frac{0.85R_j}{(N^{\mathrm{ref}})^2}<0.
```

This treats application counts as continuous for a local comparison. An oversubscribed public pool has the same negative-slope form when its available capacity is fixed. Mass applying increases public competition and, above $`2C_j`$ , raises future thresholds. More referrals compete for finite $`R_j`$ . Choosing a channel changes other people's visibility.

### AI polish and hybrid strategies

```math
\frac{\partial\mu_{\mathrm{resume}}}{\partial\rho}=-0.32L_k.
```

Under the current formula, AI adoption reduces the contribution of polish. For an otherwise identical reviewed application, the referral score bonus is $`0.24\times0.85=0.204`$ . Networking affects access and communication; practice affects OA/onsite performance, giving the two a route to complement each other. Population, strategy shares, shared capacity and finite HC still determine outcomes. Multiplying a few fixed stage probabilities does not give a person's six-month success probability.

### Relative advantage can coexist with lower absolute success

In the current mixed baseline, sponsorship-needing Networker–Grinders have **18.06%** offer success and **0.863%** OA invitation rate. Grinders have **8.85% / 0.129%**; Networkers have **8.69% / 0.940%**. At the evolution candidate of 79% hybrid, 20% spammer and 1% cheater, hybrid success is **9.7793%**, and it still leads in the joint re-entry check.

These compare different market compositions and whole strategy bundles, including effort, application volume and tier targeting. [Mixed baseline](mixed-baseline-2026-11-28.md) · [Evolution and re-entry validation](referral-evolution-2026-11-28.md)

## 11. Outer population adaptation

People keep their strategies throughout a season. Each outer round runs independent seasons, then uses sponsorship-needing success $`r_k^{(q)}`$ to update the next round's whole-market mixture. Here $`x`$ is measured in **percentage points**:

```math
x_0=20,\quad x_5=1,\quad
\sum_{k\in\mathcal F}x_k=79,\qquad
\bar r=\frac1{79}\sum_{k\in\mathcal F}x_kr_k.
```

For seven strategies, $`\mathcal F=\{1,2,3,4,6\}`$ ; the twelve-strategy experiment adds $`\{7,8,9,10,11\}`$ . The update is:

```math
z_k=x_k\left[(1-\lambda)+\lambda\frac{r_k}{\bar r}\right]^{\nu_q},
\qquad\lambda=0.8.
```

If $`\bar r=0`$ , shares stay unchanged. Otherwise rescale $`z_k`$ with an exploration floor of 0.25 percentage points per free strategy:

```math
x'_k=\max(0.25,c_*z_k),\qquad
\sum_{k\in\mathcal F}x'_k=79.
```

 $`c_*`$ is determined by the remaining mass after applying the floor; simply normalizing and then clipping would not preserve the total. Rounds 1–12 use $`\nu_q=1`$ , rounds 13–24 use 3, and round 25 onward uses 1. This is experimental update strength, not a prediction of real-world adaptation speed.

The saved experiment uses 50 seasons per round, at least 40 and at most 80 rounds. Compare mean shares in two consecutive eight-round windows:

```math
\max_{k\in\mathcal F}
\left|\bar x_k^{\mathrm{recent}}-\bar x_k^{\mathrm{previous}}\right|<0.25.
```

Among active strategies whose recent mean share exceeds 0.5%, recent eight-round mean success rates must also satisfy:

```math
\max_{k\in\mathcal A}\bar r_k-\min_{k\in\mathcal A}\bar r_k<0.002.
```

Once satisfied, average the last eight rounds, remove strategies below 0.5%, redistribute the free 79% and quantize to 0.1 percentage points by largest remainders, preserving both fixed shares. Late learning in the twelve-strategy experiment is approximately 76.75% hybrid; 79% is the candidate after removing exploration floors.

Validation then runs 1,000 seasons for the candidate and 1,000 for a market where the nine absent strategies **return simultaneously at 1% each**, reducing hybrid to 70%. This checks numerical stability and joint re-entry within the specified strategy set. It is not a Nash/ESS proof over all possible strategies, and individual agents do not use reinforcement learning to change effort within a season.

## 12. Reproduction, data and further details

- [Mixed-demo settings](scenarios/mixed-baseline-2026-11-28.json) / [complete demo data](../dist/demo-baseline.json): 12,000 people, 1,000 seasons, 26 weeks, 10% needing sponsorship and a 25% referral cap; remaining parameters are in the JSON.
- [Evolution settings](scenarios/referral-evolution-2026-11-28.json) / [round summaries and validation](benchmarks/referral-evolution-2026-11-28.json): spammer fixed at 20%, cheater at 1%; sponsorship-needing success drives the whole market.
- [Hiring engine](../dist/engine.js): markets, effort, queues, scores, matching and statistics.
- [Adaptation functions](../experiments/evolution.mjs) / [runner](../scripts/capped-evolution.mjs): updates, floors, stopping and joint re-entry.
- [Sponsorship](mixed-visa-model.md), [delays](recruiting-timing-model.md), [firm referral capacity](referral-capacity-model.md): change records and historical experiments, in Chinese. Older documents preserve their original versions/defaults; this appendix describes the current model.
- [Mechanism/source mapping](../dist/visuals.js): the sources and notes used by the site's Rules & sources dialog. Exploratory ATS is a portfolio weight in this game; UCB learning is not implemented.

Each season mixes the base seed with its index. Firms, sponsorship assignment and delays use separate random streams. The same code, settings, seed and runtime reproduce results; parameter changes can alter subsequent paths. Reports retain historical results and source hashes, and cache reuse is not counted as new independent samples.

After starting the local service:

```sh
node scripts/run-scenario.mjs docs/scenarios/mixed-baseline-2026-11-28.json
node scripts/capped-evolution.mjs learn
node scripts/capped-evolution.mjs validate
```

The first command reruns the mixed baseline; the other two run full adaptation and validation. They use local service/Metal paths and may update the last result displayed locally.
