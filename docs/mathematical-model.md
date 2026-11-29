# 數學分析與公式

**繁體中文（目前） · [English](mathematical-model.en.md) · [回 README](../README.md)**

這份附錄把這個玩具背後的規則攤開來看：每一張申請怎麼往下走、大家湧向同一策略後會發生什麼，以及畫面上的數字到底怎麼算。想看結果，先看 README；想看為什麼會跑出這些結果，再看這裡。

對應招聘模型 **v1.4.0**、演化規則 **adaptation v2.0.0**；整理日期 **2026-11-28**。招聘規則對照 [engine.js](../dist/engine.js)，演化對照 [evolution.mjs](../experiments/evolution.mjs)。下面的係數是目前遊戲採用的設定，分析則由這些規則推得。本次整理不改公式或重跑實驗。

## 1. 符號與一場市場

| 符號 | 意義 |
| --- | --- |
| $`i,j,k,g,t,w`$ | 參賽者、公司、策略、簽證族群、獨立招募季、季內週次 |
| $`N,T,H`$ | 每季人口、重複季數、每季觀察期限 |
| $`x_k,N_k`$ | 策略權重、實際整數人數 |
| $`e_k=(a_k,b_k,n_k,p_k)`$ | 投遞／刷題／Networking／作品與客製精力，合計 100 |
| $`A_k`$ | 每人每週投遞上限，獨立於市場人口比例 |
| $`\theta_i,\pi_i`$ | 真實能力、背景訊號 |
| $`V_i,S_j`$ | 是否需要贊助、公司本季是否支援贊助 |
| $`C_j,K_j(w)`$ | 公司每週審閱容量、第 $`w`$ 週剩餘 HC |
| $`\rho,\delta,\eta,\alpha`$ | AI 履歷滲透、初階 HC 縮減、探索型 ATS 比例、內推容量比例 |

策略以程式的 **0–11** 編號；README 的參賽者編號是 **1–12**。原始七種使用 $`k=0,\ldots,6`$ ，擴充模式加上 $`k=7,\ldots,11`$ 。[全部精力、投遞上限與目標公司權重](../README.md#每個策略怎麼設定)

先算 $`N x_k/\sum_\ell x_\ell`$ ，取整數下限，再按小數餘數由大到小補足 $`N`$ 人。需贊助人數也用最大餘數法，使全市場精確等於 $`\mathrm{round}(N\,v)`$ ； $`v`$ 為 `visaShare`，同一策略內隨機分配身分。

令 $`\mathrm{clip}(z)=\min(1,\max(0,z))`$ ，則：

```math
\theta_i=\mathrm{clip}(0.5+0.15Z_i),\qquad
\pi_i=\mathrm{clip}(0.5+0.20Z'_i),\qquad Z_i,Z'_i\sim\mathcal N(0,1).
```

程式是把超界值壓到 0／1，邊界會有點質量，並非反覆重抽的截斷常態。各策略使用相同分布；贊助身分不改變能力與背景。模型目前沒有再按職種、年資或國際生身分調整能力分布。

## 2. 職缺、初階縮減與有限名額

三層公司的原始數量為 $`(25,50,75)`$ ，單家公司 HC 為 $`(3,2,1)`$ 。職缺同步縮放時， $`f=N/700`$ ；關閉時 $`f=1`$ ：

```math
J_\tau=\max(1,\mathrm{round}(f\,j_\tau)),\qquad
K_{\mathrm{base}}=\sum_{\tau=0}^{2}J_\tau h_\tau.
```

每家公司以 65% 機率標為初階， $`D_j\sim\mathrm{Bernoulli}(0.65)`$ 。初階公司的每個原始名額各自以 $`\delta`$ 機率移除：

```math
K_j(0)=
\begin{cases}
h_{\tau(j)},&D_j=0,\\
\mathrm{Binomial}(h_{\tau(j)},1-\delta),&D_j=1.
\end{cases}
```

所以，對目前的市場生成規則：

```math
\mathbb E[K_{\mathrm{published}}]=(1-0.65\delta)K_{\mathrm{base}},\qquad
\mathbb E[K_{\mathrm{active}}]=(1-\gamma)(1-0.65\delta)K_{\mathrm{base}},
```

其中 $`\gamma`$ 是幽靈／凍結職缺比例。幽靈公司的名額保留在「公布 HC」分母，但不錄用；初階標記只影響名額縮減，沒有候選人年資硬過濾。

每人最多接受一份 Offer，公司錄用後扣除剩餘 HC。延長到 26 週不新增名額：

```math
\sum_i Y_i\leq \min(N,K_{\mathrm{active}}),\qquad
Y_i=\mathbf 1\{\text{第 }H\text{ 週內接受 Offer}\}.
```

這就是個人策略與全市場結果可能分開的原因：更會競爭，不會自動創造更多 HC。

## 3. 精力如何轉成能力與訊號

每週精力固定。刷題準備值：

```math
B_k(w)=\mathrm{clip}\left(0.12+0.006b_k+0.012w\,\frac{b_k}{40}\right).
```

開源建構者、作品刷題派、人脈建構者（ $`k\in\{4,8,11\}`$ ）的作品值：

```math
P_k(w)=\mathrm{clip}\left(0.08+0.085\max(0,w-3)\frac{p_k}{50}\right)d(w),
\qquad
d(w)=\begin{cases}0.5,&w\leq6,\\1,&w>6.\end{cases}
```

其他策略：

```math
P_k(w)=\mathrm{clip}\left(\frac{p_k}{100}(0.6+0.04w)\right)m_k,\qquad
m_k=\begin{cases}0.15,&k\in\{0,5,10\},\\1,&\text{其他}.\end{cases}
```

溝通與作品綜合值，以及各策略固定的履歷潤飾值：

```math
M_k(w)=\mathrm{clip}(0.2+0.007n_k+0.5P_k(w)).
```

```math
(L_0,\ldots,L_{11})=(0.98,0.30,0.45,0.95,0.50,0.95,0.55,0.65,0.50,0.45,0.90,0.50).
```

每週內推代幣為：

```math
Q_{i,w}=\left\lfloor\frac{n_k}{10}\right\rfloor+
\mathrm{Bernoulli}\left(\frac{n_k\bmod10}{10}\right)+\mathbf 1\{k=3\}.
```

代幣不跨週累積，通過簽證資格後才消耗；先送出的合資格申請優先使用代幣。精準狙擊手多出的 1 枚是「直接聯繫主管」的等效訊號設定，沒有另建主管聯絡網或機會到達率。

每週最多送出 $`A_k`$ 份，每家公司當週至多一次，抽樣嘗試上限為 $`3A_k`$ 。額滿、黑名單、已有進行中申請會被跳過，所以實際量可能較低。被拒後下週可重投；「投遞件數」不等於「不同公司數」。投遞上限由策略表直接設定，並不是用 $`a_k`$ 自動換算。

## 4. 簽證資格與共用競爭池

公司本季支援狀態按層級支援率抽樣一次： $`S_j\sim\mathrm{Bernoulli}(s_{\tau(j)})`$ 。資格：

```math
E_{ij}=1-V_i(1-S_j).
```

只有需要贊助、又投到不支援公司的組合被擋下。投遞先記件數、再過濾，因此被擋下仍消耗額度。兩個族群共用審閱、面試與 HC；支援贊助的公司也可以錄用不需贊助者。`visaShare` 與公司支援率是不同參數。

## 5. 公開投遞與內推，兩條都會擁塞

每週審閱基準為 $`c`$ ，層級乘數為 $`(1.5,1,0.75)`$ ：

```math
C_j=\max(1,\mathrm{round}(c\,m_{\tau(j)})),\qquad
R_j=\min(C_j,\mathrm{round}(\alpha C_j)).
```

令 $`N^{\mathrm{ref}}_{j,w}`$ 、 $`N^{\mathrm{pub}}_{j,w}`$ 為通過簽證資格的兩個申請池：

```math
q_{j,w}=\min(R_j,N^{\mathrm{ref}}_{j,w}),\qquad
u_{j,w}=\min(C_j-q_{j,w},N^{\mathrm{pub}}_{j,w}).
```

各池不放回均勻抽樣。因此，池中單件申請的審閱機率為：

```math
p^{\mathrm{ref}}_{\mathrm{seen}}=
0.85\min\left(1,\frac{R_j}{N^{\mathrm{ref}}_{j,w}}\right),\qquad
p^{\mathrm{pub}}_{\mathrm{seen}}=
\min\left(1,\frac{C_j-q_{j,w}}{N^{\mathrm{pub}}_{j,w}}\right).
```

分母為零代表沒有該類申請，無須計算其單件機率。內推抽中後還有 85% 可見度檢查，失敗仍占用處理額度。內推未用名額交回公開池；超額內推當週不處理，不跨週排隊，也不自動改投公開池。公開池空時不放寬內推上限。

目前展示情境 $`c=15,\alpha=0.25`$ ，得到 $`C=(23,15,11)`$ 、 $`R=(6,4,3)`$ 。25% 限制的是審閱名額，並非錄用率或錄用配額。

舊版 `referralMode=0` 的公開審閱機率為 $`\min(1,C_j/N^{\mathrm{pub}})`$ ，每件內推獨立有 0.85 可見度，沒有共用公司容量上限。這是保留的歷史對照。

## 6. ATS、OA 與 Onsite 評分

令 $`I_{\mathrm{ref}}`$ 表示這份申請使用內推， $`X_j`$ 表示探索型 ATS（按 $`\eta`$ 抽樣）。被審閱後的履歷分數：

```math
S^{\mathrm{resume}}_{ijw}
=0.45\pi_i+0.32(1-\rho)L_k+0.24(0.85I_{\mathrm{ref}})
+0.35X_jP_k(w)+\epsilon_1,\qquad \epsilon_1\sim\mathcal N(0,0.10^2).
```

初始門檻 $`b_{j,1}=(0.35,0.31,0.27)_{\tau(j)}`$ 。通過條件為 $`S^{\mathrm{resume}}_{ijw}\geq b_{j,w}`$ 。若公開池大於 $`2C_j`$ ，下一週門檻上升：

```math
b_{j,w+1}=
\begin{cases}
\min(b_{j,1}+0.16,b_{j,w}+\iota),&N^{\mathrm{pub}}_{j,w}>2C_j,\\
b_{j,w},&\text{其他},
\end{cases}
```

其中 $`\iota`$ 是 `inflation`。門檻不因之後人少而下降；內推也要通過同一門檻。

令 $`\chi_i=\mathbf 1\{k=5\}`$ 、作弊加成 $`\Delta=0.28`$ ：

```math
S^{\mathrm{OA}}_{iw}=0.50\theta_i+0.50B_k(w)+\Delta\chi_i+\epsilon_2,
\qquad\epsilon_2\sim\mathcal N(0,0.12^2).
```

```math
S^{\mathrm{onsite}}_{iw}
=0.55\theta_i+0.25B_k(w)+0.20M_k(w)+0.3\Delta\chi_i+\epsilon_3,
\qquad\epsilon_3\sim\mathcal N(0,0.11^2).
```

OA 門檻依層級為 $`(0.56,0.50,0.44)`$ ；Onsite 為 $`(0.60,0.54,0.47)`$ 。評分使用事件實際到期週的準備與作品值，等待期間仍成長。

作弊者在各關評分前，分別以 `detectOA`、`detectOnsite` 機率被偵測；偵測會取消該公司進度並封鎖到季末。若以 $`\mu`$ 表示不含雜訊的分數，給定當下狀態、確實走到該關時，通過機率可寫成：

```math
p_{\mathrm{OA}}=(1-d_{\mathrm{OA}}\chi_i)
\left[1-\Phi\left(\frac{\tau_{\mathrm{OA}}-\mu_{\mathrm{OA}}}{0.12}\right)\right],
```

```math
p_{\mathrm{onsite}}=(1-d_{\mathrm{onsite}}\chi_i)
\left[1-\Phi\left(\frac{\tau_{\mathrm{onsite}}-\mu_{\mathrm{onsite}}}{0.11}\right)\right].
```

 $`\Phi`$ 是標準常態 CDF。這是關卡通過機率，通過 Onsite 後仍須競爭剩餘 HC。

## 7. 招募時間與 Offer 配對

有等待模式下， $`r_0,i_0,o_0`$ 分別是 `responseWeeks`、`interviewWeeks`、`offerDelayWeeks`，三段延遲為：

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

通過 ATS 的申請先進回覆佇列；回覆到期時公司仍有名額、本人仍在求職，才計入 `ats`（UI 的「OA 邀請」）。OA 在邀請後一週，Onsite 在邀請後 $`D_I`$ 週，之後再等 $`D_O`$ 週決策。正常走完的單份成功申請：

```math
w_{\mathrm{offer}}-w_{\mathrm{apply}}=D_R+D_I+D_O.
```

展示基準 $`(r_0,i_0,o_0)=(2,3,3)`$ ，完整流程可能為 **6–12 個經過週**；第 1 週投遞，最快第 7 週接受 Offer。一般預設 $`o_0=1`$ ，則為 4–10 週、最快第 5 週接受。未完成、名額已用盡或被其他成功申請取代的流程不算成功。模型仍保留 OA 關卡，沒有無 OA 的面試分支。

每週先處理到期決策、Onsite、OA、回覆，再配對 Offer，最後讓尚未上岸者投新申請。公司對當週可決策者按 Onsite 分數排序；同分按人物 ID。候選人選較高層級公司，同層級按公司 ID；被放棄的名額繼續遞補。決策等待不預留 HC；已接受 Offer 者離開本季求職市場。

舊版 `timingMode=0` 是當週 ATS、下週 OA、再下週 Onsite 與配對。

## 8. 畫面上的統計怎麼算

令 $`W_{kgt},N_{kgt},A_{kgt},I_{kgt},O_{kgt}`$ 分別為該策略／族群／季的成功人數、參賽人數、投遞件數、已收到的 OA 邀請件數、Onsite 次數：

```math
\widehat p^{\mathrm{offer}}_{kg}=
\frac{\sum_tW_{kgt}}{\sum_tN_{kgt}},\qquad
\widehat p^{\mathrm{invite}}_{kg}=
\frac{\sum_tI_{kgt}}{\sum_tA_{kgt}},\qquad
\widehat p^{\mathrm{conversion}}_{kg}=
\frac{\sum_tW_{kgt}}{\sum_tO_{kgt}}.
```

第一個按人，後兩個按事件。全部投遞包含簽證被擋下的件數；同一人可有多次 OA／Onsite，但只能接受一份 Offer。所有漏斗柱狀數字顯示跨季件數的平均；柱長用平方根縮放，不能直接把長度當百分比。

全體勝率以兩個族群的實際人數加權。每季分組人數固定時，合計人數的勝率也等於各季勝率的平均。若 $`q_t=W_{kgt}/N_{kgt}`$ ，95% 區間半寬：

```math
\bar q=\frac1T\sum_tq_t,\qquad
s_q^2=\frac1{T-1}\sum_t(q_t-\bar q)^2,\qquad
h_{95}=1.96\sqrt{\frac{s_q^2}{T}}.
```

抽樣單位是獨立招募季；同季參賽者會競爭，沒有把所有人當成獨立 Bernoulli 試驗。只有一季時不提供區間；空族群顯示「—」。區間反映模擬抽樣波動，不涵蓋模型設定的不確定性。

全市場填補率計算為「逐季比率的平均」：

```math
\widehat F=\frac1T\sum_t\frac{\sum_{k,g}W_{kgt}}{K_{\mathrm{published},t}}.
```

HC 為零的季，其填補率定為 0。這不必等於平均錄用人數除以平均 HC，因為各季 HC 有抽樣波動；幽靈 HC 包含在分母。

時間指標分開定義：

- **成功者中位週**：合併所有季成功者的接受週次取中位數，從季初起算。沒有成功者時為空。
- **全體中位週**：跨季累積成功比例首次達 50% 的週次；沒有達到就沒有中位數。
- **平均回覆等待**：只對收到邀請的申請平均 $`w_{\mathrm{invite}}-w_{\mathrm{apply}}`$ 。
- **成功申請平均耗時**：只對最後接受的那份申請平均 $`w_{\mathrm{offer}}-w_{\mathrm{apply}}`$ 。
- **期末仍在流程中**：未上岸且仍有至少一個有效待處理事件的人數，同人只算一次。

## 9. 輔助經濟效用

令 $`d_{i,w}`$ 為當週到期的 OA／Onsite 事件數， $`a_{i,w}`$ 為實際投遞數。仍在求職者的疲勞累積：

```math
B_i^{\mathrm{fatigue}}=\sum_{w:\,\text{本週配對後仍未上岸}}
\max(0,100+8d_{i,w}+0.08a_{i,w}-110).
```

令 $`T_i`$ 為接受 Offer 週次，未成功者取 $`H`$ ； $`D_i`$ 為被偵測次數：

```math
U_i=100Y_i+\mathrm{TierBonus}_i
-0.2B_i^{\mathrm{fatigue}}-15\frac{T_i}{16}-80D_i.
```

大／中／小公司獎勵為 30／15／0，未上岸者獎勵為 0。延長期限後仍每週扣 $`15/16`$ ，分母不換成 $`H`$ 。疲勞只影響效用，不反過來降低分數或投遞量；主排行與本次演化仍使用 Offer 勝率。

## 10. 由公式看宏觀與個人的拉扯

### 單件邀請為什麼這麼低

給定當週公司、申請池、能力與策略狀態，忽略尚未送達回覆可能失效的部分，送進回覆佇列的機率為：

```math
p_{\mathrm{scheduled}}=
E_{ij}\,p_{\mathrm{seen}}
\left[1-\Phi\left(\frac{b_{j,w}-\mu_{\mathrm{resume}}}{0.10}\right)\right].
```

這三個因子是簽證資格、被看見、被看見後通過評分。真正收到邀請還要在期限內等到回覆、公司未額滿、本人尚未接受其他 Offer，因此不高於這個機率。

### 海投與內推都有擁塞外部性

當內推池超額，固定公司容量下：

```math
\frac{\partial p^{\mathrm{ref}}_{\mathrm{seen}}}{\partial N^{\mathrm{ref}}}
=-\frac{0.85R_j}{(N^{\mathrm{ref}})^2}<0.
```

這把申請件數視為連續量來看局部變化。公開池在其可用容量固定且超額時，也有同型的負斜率。海投增加公開競爭，超過 $`2C_j`$ 還提高之後的門檻；內推增加則競爭有限的 $`R_j`$ 。個人採用某種通道會影響其他人的可見度。

### AI 包裝與 hybrid

```math
\frac{\partial\mu_{\mathrm{resume}}}{\partial\rho}=-0.32L_k.
```

在目前公式裡，AI 普及會減少潤飾訊號的分數貢獻；同一份被審閱申請的內推加分為 $`0.24\times0.85=0.204`$ 。Networking 影響前端與溝通值，刷題影響 OA／Onsite，兩者有機會互補。總人口、策略分布、共同容量與有限 HC 仍會改變最終結果，不能只把幾個固定關卡機率相乘當個人半年錄取率。

### 相對領先，可以和絕對勝率下降同時發生

在目前的十二策略混合基準，需贊助 hybrid 的 Offer 勝率為 **18.06%**，OA 邀請率為 **0.863%**；純刷題為 **8.85%／0.129%**，純內推為 **8.69%／0.940%**。當演化候選變成 hybrid 79%、海投 20%、作弊 1%，hybrid 勝率為 **9.7793%**，仍在共同回歸測試中領先。

這些是兩種市場組成下的結果；比較的是包含精力、投遞量、目標公司在內的整套打法。[混合基準](mixed-baseline-2026-11-28.md) · [演化與回歸驗證](referral-evolution-2026-11-28.md)

## 11. 策略比例的外層演化

單季內每個人保持固定策略。外層每輪先跑多個獨立招募季，再依需贊助者的勝率 $`r_k^{(q)}`$ 更新下一輪全市場比例。以下 $`x`$ 以**百分比點**表示：

```math
x_0=20,\quad x_5=1,\quad
\sum_{k\in\mathcal F}x_k=79,\qquad
\bar r=\frac1{79}\sum_{k\in\mathcal F}x_kr_k.
```

七策略時 $`\mathcal F=\{1,2,3,4,6\}`$ ；十二策略再加入 $`\{7,8,9,10,11\}`$ 。更新：

```math
z_k=x_k\left[(1-\lambda)+\lambda\frac{r_k}{\bar r}\right]^{\nu_q},
\qquad\lambda=0.8.
```

若 $`\bar r=0`$ ，保持原比例。其餘情況把 $`z_k`$ 重新縮放，帶入每種 0.25 個百分點的探索保底：

```math
x'_k=\max(0.25,c_*z_k),\qquad
\sum_{k\in\mathcal F}x'_k=79.
```

 $`c_*`$ 由保底後剩餘的總量決定；不是先正規化後逐項截斷就結束。第 1–12 輪 $`\nu_q=1`$ ，第 13–24 輪 $`\nu_q=3`$ ，第 25 輪起回到 1。這是實驗的更新強度，不是人們在現實中換策略的速度。

本次設定每輪 50 季、最少 40 輪、最多 80 輪。比較前後兩組各 8 輪的平均比例：

```math
\max_{k\in\mathcal F}
\left|\bar x_k^{\mathrm{recent}}-\bar x_k^{\mathrm{previous}}\right|<0.25.
```

對最近平均占比大於 0.5% 的活躍策略，最近 8 輪的平均勝率還需滿足：

```math
\max_{k\in\mathcal A}\bar r_k-\min_{k\in\mathcal A}\bar r_k<0.002.
```

滿足後取最近 8 輪平均，移除低於 0.5% 的策略，把可移動的 79% 重新分配，再用最大餘數法量化到 0.1 個百分點精度（固定兩種不動），形成候選。十二策略的學習末段約為 hybrid 76.75%；去掉探索保底後才得到 79%。

再做兩組各 1,000 季驗證：候選市場，以及退出的九種策略**同時各以 1% 回歸**、hybrid 降為 70% 的市場。這是既定策略集合下的數值穩定與共同回歸檢查，不是對所有可能策略的 Nash／ESS 證明。也沒有讓個別代理人在季內透過強化學習改變精力。

## 12. 重現、原始資料與延伸

- [混合展示設定](scenarios/mixed-baseline-2026-11-28.json)／[完整展示資料](../dist/demo-baseline.json)：12,000 人、1,000 季、26 週、需贊助 10%、內推上限 25%；其餘參數見 JSON。
- [演化設定](scenarios/referral-evolution-2026-11-28.json)／[逐輪摘要與驗證](benchmarks/referral-evolution-2026-11-28.json)：海投 20%、作弊 1%，需贊助者勝率驅動全市場比例。
- [招聘引擎](../dist/engine.js)：市場、精力、佇列、評分、配對與統計。
- [演化函式](../experiments/evolution.mjs)／[執行器](../scripts/capped-evolution.mjs)：更新、保底、停止條件與共同回歸。
- [簽證規則](mixed-visa-model.md)、[等待規則](recruiting-timing-model.md)、[公司端內推容量](referral-capacity-model.md)：各次改動與歷史實驗。舊文件的版本與預設保留原樣，本附錄對應當前模型。
- [機制與文獻對照](../dist/visuals.js)：網站「規則與文獻」使用的來源與說明。探索型 ATS 在遊戲裡是作品權重，沒有實作 UCB 學習。

每季 seed 由基準 seed 與季索引混合；公司、身分與延遲使用分開的亂數流。相同程式、設定、seed 與執行環境可重現；參數變動可能改變後續隨機路徑。歷史結果與來源雜湊保留在報告中，沒有把快取重用算成新的獨立樣本。

啟動本機服務後：

```sh
node scripts/run-scenario.mjs docs/scenarios/mixed-baseline-2026-11-28.json
node scripts/capped-evolution.mjs learn
node scripts/capped-evolution.mjs validate
```

第一個指令重跑混合基準；後兩個執行完整演化與驗證。這些指令會使用本機服務／Metal，並可能更新本機最後顯示的結果。
