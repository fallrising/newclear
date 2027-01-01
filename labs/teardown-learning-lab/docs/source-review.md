# 固定來源檢視與方法取捨

查閱日：`2027-01-01`。上游：`elvarofficial/teardown`，固定 commit `a91262ac1109051e014662d42ecb0b7bc1f113b1`。以下是原始碼與文件檢視，**沒有安裝、啟動或量測上游 runtime**；不以其流量、展示影片、FPS 宣稱或本文件分析代替實測。

本 lab 的範圍與契約見 [SDD](../SDD.md)；驗收見 [SUCCESS](../SUCCESS.md)。

## 1. 可定位的原始來源

所有連結固定至同一 commit，避免 main 漂移：

| 來源 | 本次觀察與用途 |
| --- | --- |
| [README.md](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/README.md) | 了解上游定位與使用入口；展示宣稱僅作待核實的描述 |
| [SKILL.md](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/SKILL.md) | 借鑑 runtime、主題參考與逐幀 render 的分工；作為研究對象，不作為本 repo 的治理指令 |
| [sims/build.mjs](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/build.mjs) | 檢視組裝與共用模組邊界；本次不執行、不採作 runtime dependency |
| [sims/v8-shared/kin.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/v8-shared/kin.js) | 活塞 slider-crank 幾何與簡化 pressure 函式的主要判讀依據 |
| [sims/v8-shared/engine.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/v8-shared/engine.js) | 機構畫面與共享模型的關係；共享狀態有助於一致呈現，但不能證明物理正確 |
| [sims/v8-shared/console.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/v8-shared/console.js) | readouts／儀表與視覺呈現的結合；需追到計算來源才可判定數值意義 |
| [sims/strandbeest-shared/jansen.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/strandbeest-shared/jansen.js) | 連桿位置的兩圓交點幾何，不等同力學或接觸求解 |
| [sims/strandbeest-shared/film.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/strandbeest-shared/film.js) | 風到轉速的預設映射與導覽行為，作為「設計設定」的例子 |
| [LICENSE](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/LICENSE) | MIT 授權；未來實際採用程式／素材時保留所需授權與歸屬 |

## 2. 不可混為一談的三種正確

### 幾何正確有固定前提

V8 的 `kin.js` 使用 slider-crank 幾何計算活塞位置；在固定剛體長度、角度定義與可解域下，這是可核對的機構幾何。它不會自動給出燃燒熱力學、摩擦、氣體交換或真實引擎性能。看到正確往復運動，不能推論馬力或效率已被求解。

同檔的 `pressure(ps)` 以相位為輸入，採簡化分段曲線；其中進氣段的 `0.9 bar` 與燃燒相關係數是模型設定。它不是由完整熱力學狀態求解而得的實測壓力。若 readout 由此推導，它至多繼承這些前提，不因為與動畫共用函式就升格為實測。依據：[kin.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/v8-shared/kin.js)、[console.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/v8-shared/console.js)。

Jansen linkage 的 `jansen.js` 用兩圓交點建立連桿幾何；這回答「給定桿長與轉角時，連接點在哪裡」。`film.js` 的風到轉速則採預設冪次映射，不是由風力、阻力、慣量與地面接觸共同求解的動態模型。依據：[jansen.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/strandbeest-shared/jansen.js)、[film.js](https://github.com/elvarofficial/teardown/blob/a91262ac1109051e014662d42ecb0b7bc1f113b1/sims/strandbeest-shared/film.js)。

### 內部一致不等於外部真實

共享狀態／函式能使圖、儀表與文字一致，並減少多份規則漂移。但三者也可能一致地呈現同一個錯誤模型。每個輸出仍需來源、假設、範圍及獨立參考值。機構幾何要驗證幾何約束；物理近似要另說明校準或測量依據；UI 一致只能證明其呈現契約。

本 lab 的點數模型也遵守同樣界線：整數結果可以被精確驗證，但 lease 長度、fencing 及單 consumer 是設計設定，不能宣稱所有 queue 都如此運作。

### 可理解不等於已學會

可以拖曳、播放或觀看拆解，不等於學習者能說明因果，或把理解用到陌生題。本 lab 因此把「預測—干預—解釋—遷移」列為活動鏈，並把真人驗收獨立保留為 AC-09。這是我們的研究設計，尚無學習效果數據。

## 3. 每個 readout 的可信度標籤

標籤描述來源，不作單一高低排名。精確幾何仍有前提；實測仍有儀器誤差與適用範圍。

| 類型 | 介面必需顯示 | 可用的證據 | 不可宣稱 |
| --- | --- | --- | --- |
| 幾何／規則推導 | 公式或規則、輸入、固定假設、可解域 | 約束殘差、獨立參考解、逐步狀態與不變量 | 只因可計算就符合所有真實系統 |
| 近似 | 被省略的因素、參數、有效範圍 | 與明確基準的誤差及已知失效情況 | 未校準近似等於量測或性能預測 |
| 實測 | 來源、日期、單位、方法、誤差與版本 | 可回查的測量紀錄與方法 | 沒有測量只貼「實測」標籤 |
| 設計設定 | 設定理由、是否可調、哪些結論依賴它 | 本模型契約與固定情境 | 預設參數是自然定律或產品保證 |

一個 readout 可同時包含推導與設定：例如「租約剩餘 2 ticks」由 logicalTime 與 expiresAt 推導，而租約長度 3 ticks 是設計設定。展開說明要能看見兩者，不只貼一個籠統的「已驗證」。本輪沒有本 lab 的實測 readout。

## 4. 採用、調整與延後

| 上游方法 | 本 lab 的決策 |
| --- | --- |
| runtime 與主題參考分工 | 採用概念；先查既有 observatory 相容性，不假定已有可直接 import 的共享庫 |
| 同一模型驅動畫面與數字 | 採用，並增加模型不變量、資料來源與獨立驗證 |
| 逐幀 `render(t)` 可重建畫面 | 借用可重建性；離散業務事件才決定 state，動畫 `t` 只表現已知事件，不推進業務時間 |
| 可干預、可拆解的畫面 | 採用；干預必須成為有版本的真 action，不能只改呈現 |
| 閒置 25 秒自動導覽 | 不直接沿用；學習流程由使用者啟動、可停、手動恢復，避免未提交預測就揭露結果 |
| 機械 3D 與效果展示 | 延後；需另一個問題、幾何／數值測試與可存取性設計 |

## 5. Repo 內的比較依據

查核基準為 newclear `5d7fcfcf3811235a18c562ad4933d43f2d0bcde8`：

- [Middleware Observatory README](../../middleware-observatory/README.md)、[SDD](../../middleware-observatory/SDD.md)、[model contract](../../middleware-observatory/docs/model-contract.md)：已存在純模型、播放器與 Kafka offset-replay。重用契約必須檢查具體差異，尤其 action 參數、版本及分支保留。
- [Handwired Learning README](../../handwired-learning/README.md)：數值模型驗證與真人試用分開；非法／超界時停止並顯示原因，而非硬截斷成表面成功。
- [根 AGENTS](../../../AGENTS.md)與[project-success](../../../docs/project-success.md)：文件檢查、CI、審查及 runtime／真人驗收各自記錄；未驗主線不可標為可用。

本次沒有 vendor 上游、安裝套件、複製上游 runtime／素材或生成音效／音樂。若後續採用 MIT 程式碼，須逐檔記錄採用來源與版本，保留授權及歸屬；來源分析本身不等於已完成後續素材授權盤點。
