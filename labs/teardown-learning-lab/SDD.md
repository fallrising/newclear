# Teardown Learning Lab 技術方案

## 1. 問題與交付邊界

希望驗證的問題是：把系統規則做成可干預、可回放、可查證的模型，再讓學習者留下預測與解釋，是否能幫助理解故障的因果邊界？漂亮動畫、共用數字或自動導覽本身不能回答這個問題。

本次 [issue #1374](https://github.com/fallrising/newclear/issues/1374) 交付**方案文件**，驗收沿用 [SUCCESS](SUCCESS.md) 的 AC-01～AC-04；不在此建立另一套文件 AC。AC-05～AC-08 與 AC-09 是未來主線的待驗條件，沒有 runtime 實作或部署。本設計使用合成資料。

第一題選一般 queue 的 ACK gap／冪等，原因是狀態小、反事實清楚，且可用整數建立精確結果。初始點數 `0`、唯一訊息 `M1` 的效果為 `+10`。不以機械 3D 起步，避免同時混入幾何求解、鏡頭操作及物理近似三種問題。

## 2. 從 teardown 借用的方法

借用「同一模型驅動畫面、readouts 與解說」、「分離可重用 runtime 與主題參考資料」、「可在任意時點重建畫面」以及「讓使用者改變條件」的方法。來源原碼及限制見[來源檢視](docs/source-review.md)。

本 lab 對每個可見結論標示來源類型：**幾何／規則推導、近似、實測、設計設定**。queue 的 lease 長度、單訊息及故障時點皆是設計設定；五個點數是該模型的推導結果，完成實跑後才能再附上模型測試證據。不能用「模型一致」替代「真實產品正確」或「學習有效」。

上游的閒置導覽不能無條件沿用。學習活動從明確操作開始；播放可隨時停止，只有使用者手動恢復。沒有 25 秒閒置後自行播放或揭露答案。

## 3. MVP 問題與固定前提

模型名稱為 `queue-ack-gap`，是教學用的 lease-based queue，不聲稱符合特定 queue 產品。**一般 queue ACK 與 Kafka consumer offset commit 是不同概念**；既有 Kafka `offset-replay` 用於比較邊界，不複製其產品語義到本模型。

| 項目 | 固定設計 |
| --- | --- |
| 訊息 | 僅 `M1`，`delta = 10`，message ID 在重送時不變 |
| 業務狀態 | 初始點數 `0`；整數；可列出持久化效果紀錄 |
| 消費者 | 一個 consumer；同時最多一個有效 attempt |
| queue | available → in-flight → acked；租約到期可再次投遞 |
| 租約 | 每次投遞取得新 attempt ID，`expiresAt = logicalTime + 3` |
| 時間 | 非負整數 logical time，只由明確 `tick` action 加一 |
| 故障 | consumer 崩潰丟失私有工作；queue 與業務已提交資料保留 |
| 網路 | 不模擬真實延遲、分區、broker 儲存、queue 自身崩潰或產品重試策略 |
| 並發 | 不模擬多 consumer；租約失效後拒絕舊 attempt 的後續業務提交是本教學模型的 fencing 設定，非所有 queue 的保證 |

每次執行固定一種模式；模式只能透過重設開始新的 run，不允許半途切換持久化語義：

- `none`：沒有去重，每次有效的業務 commit 都新增一筆 `+10` 效果。
- `atomic`：同一個資料庫交易同時提交去重紀錄與 `+10`；已存在 `M1` 時不產生新效果。
- `split-mark-first`：故意錯誤的對照，先在獨立交易持久化 `M1` 的去重紀錄，之後才提交效果。兩者之間容許崩潰。

## 4. 純模型與資料邊界

依賴方向為：主題模型 → 無 UI 的狀態／事件契約；回放引擎 → 模型；畫面與解說 → 狀態投影及事件。DOM、動畫、播放速度、網路與牆鐘不得改變業務模型。

提議的概念介面（**尚未實作，亦非現有 adapter 的直接相容宣告**）：

| 介面 | 責任 |
| --- | --- |
| `initialState(config)` | 驗證設定，建立新的純 JSON 初始狀態 |
| `transition(state, action)` | 驗證 action，回傳新 state 與事件；不得改寫輸入或讀取隱藏狀態 |
| `view(state)` | 純投影，產生拓撲、指標、可用操作及元件說明 |
| `explain(event, before, after)` | 由固定規則與模板產生因果解說；不得杜撰額外狀態 |
| `replay(manifest, actions)` | 驗證版本與 schema，從初始狀態逐步執行真正的 transition |

state 僅含 JSON 可序列化的字串、布林、有限整數、陣列與物件；不含函式、Map、Set、undefined、NaN、Infinity。無效值在入口拒收，不靠 renderer 補預設值掩蓋。

| 狀態區 | 最少欄位與意義 |
| --- | --- |
| 固定設定 | `mode`、`messageId`、`delta`、`leaseTicks`、模型／情境版本 |
| 時間 | `logicalTime`；非負整數 |
| queue 持久狀態 | `status`、有效 `lease { attemptId, expiresAt }` 或 null、單調遞增 `attemptCounter` |
| 業務持久狀態 | `points`、效果清單 `effects[{messageId, attemptId, delta}]`、排序後的 `processedIds` 陣列 |
| consumer 暫態 | `running`／`crashed`；當前 attempt 或 null；attempt 保存 `phase`、`duplicateAtBegin`、`markerPersisted`、待提交 delta |
| 回放外殼 | `runId`、分支、cursor、事件及預測紀錄；與業務 state 分離，不參與業務計算 |

queue 與業務持久狀態是兩個不同系統邊界；本模型不提供跨兩者交易。業務交易只影響業務資料庫；ACK 只影響 queue 的完成狀態。

### 4.1 原子交易的確切意思

`begin`／`stage-effect` 只建立 attempt 私有工作，畫面可以顯示待提交的 `+10`，但已提交點數仍不變。`commit-business` 是單一、不可再細分的模型轉移：

- `none`：一次追加效果紀錄並將點數加 10。
- `atomic`：在同一轉移內重新檢查持久化 `processedIds`。若沒有 `M1`，同時加入標記、效果紀錄及點數；若已有 `M1`，提交為重複訊息的無效果結果。任何可觀察狀態都不能只提交其中一半。
- `split-mark-first`：`persist-marker` 已先用另一筆交易提交標記；`commit-business` 只提交後續效果。新 attempt 在 `begin` 若已看到標記，則判定重複且不產生效果。這就是故意展示的錯誤，不得「修正」成最終 10。

崩潰只能插在模型 action 之間，不能插在原子 `commit-business` 內部。`crash` 清除私有工作，不回滾已提交點數／標記。重啟不直接重開 queue：必須等待原租約到期，才能有下一次投遞。

`split-mark-first` 的初次 attempt 在 `begin` 先記住 `duplicateAtBegin=false`，才能在自己已寫入 marker 後繼續效果。崩潰會丟失這個暫態；重送的 `begin` 重新讀到持久化 marker，故跳過效果。此處不引入自動修復或隱藏補償。

### 4.2 操作與有效性

所有按鈕、導覽腳本與匯入紀錄都走相同 transition。已知但目前無法執行的 action 回傳不變 state 與拒絕事件（含固定 reason code）；未知 action／格式錯誤在入口明確報錯，不加入合法歷史。

| Action | 前提及效果 |
| --- | --- |
| `deliver` | consumer 正常且 queue available；建立新 attempt ID 與租約、phase=`delivered` |
| `begin` | 當前 attempt 租約有效、phase=`delivered`；讀取去重標記，phase=`begun`；`none` 不查去重 |
| `persist-marker` | 僅 split 模式、phase=`begun`、非重複且尚未寫 marker；獨立持久化標記，保留同 attempt 的暫態 |
| `stage-effect` | phase=`begun`；非重複的 split 須已完成 marker；重複訊息暫存 delta=0，其餘為 10，phase=`staged` |
| `commit-business` | phase=`staged` 且租約有效；執行上述模式交易，phase=`committed`；重複 commit 拒絕 |
| `ack(attemptId)` | consumer 正常、phase=`committed`，token 等於有效租約且尚未到期；queue=`acked`、清租約／attempt；ACK 不再更動業務資料 |
| `crash` | consumer 正常；清除 attempt 與私有工作，consumer=`crashed`；queue 租約及已提交業務資料保留 |
| `restart` | consumer 已崩潰；恢復正常但不重建舊 attempt；等待到期／新投遞 |
| `tick` | logicalTime 加一，處理到期；即使 consumer 已崩潰也可操作 |

當租約到期，queue 變為 available 並清除有效 token；若仍有舊 attempt，清除其私有工作。已提交業務資料保留。這是有 fencing 的教學設計；若未來研究無 fencing worker，須另立版本與驗收，不能偷偷改成另一種語義。

`ack` 必須攜帶**操作當下選定的 token**，不在重播時改讀最新 token。投遞兩次必有不同 attempt ID；A1 到期後的 ACK(A1) 即使抵達時 A2 正在處理或已完成，都拒絕為 `STALE_ATTEMPT`。它不移除 A2、不減少效果、不把訊息標為完成。ACK 在 commit 之前則拒絕為 `BUSINESS_NOT_COMMITTED`。重複 ACK 與已無有效 lease 的 ACK 同樣不改狀態。

ACK 的判定順序固定為：先驗證輸入型態；再核對有效租約與 token（無租約或不符皆為 `STALE_ATTEMPT`）；再核對 consumer 正常及業務 phase 已提交（未提交為 `BUSINESS_NOT_COMMITTED`）。因此過期 ACK 不會因新 attempt 尚未提交而被誤分類。

### 4.3 事件次序與不變量

每個接受的 action（包括已知但被拒絕的操作）由回放外殼分配 **run 全域**、從 1 開始且不重用的 `actionIndex`；每個輸出事件分配同樣作用域的 `eventIndex`。純 transition 只回傳有序事件，索引由外殼附加，不參與業務狀態計算。索引保留節點建立次序，時間相同時也不重新排序；沿某分支觀看時可以有缺號，不重新緊密編號。

`tick` 的內部次序固定為：時間 `t→t+1`，再處理 `expiresAt <= t+1` 的租約到期，最後輸出該 action 的完成事件。若同一步產生多個事件，依這個順序編號。其他 action 不隱式推進時間。當時間已等於 expiresAt，租約已失效；隨後的舊 ACK 必須拒絕。UI 播放速度與動畫幀率不會改變此規則。

每一步都檢查下列不變量，失敗時停止模型並顯示診斷：

- `points` 等於持久化效果清單 delta 的總和；每筆效果的 message ID／attempt ID 可追溯。
- 一次有效 attempt 最多提交一次業務效果；`atomic` 對同一 message ID 最多一筆效果。
- queue 已 acked 時沒有有效租約；in-flight 時恰有一個有效租約。
- crash／restart／ACK 不更動既有業務效果；未提交私有修改不出現在已提交 readout。
- `atomic` 的已處理標記與效果同時存在；split 模式允許「有標記無效果」，並將其顯示為已解釋的反例。
- 無有效 token 時不能業務提交或 ACK；邏輯時間與 attemptCounter 不倒退。

不符合契約的狀態不可硬 clamp 成合法點數或靜默補齊。區分「使用者操作被拒絕」與「模型不變量破壞」；後者是應停止並保留紀錄的缺陷。未來幾何模型的無解／超界同樣顯示原因及輸入，不生成貌似可行的姿態。

## 5. Deterministic replay 與分支

匯出 manifest 最少包含 `historySchemaVersion`、`modelId`、`modelVersion`、`scenarioId`、`scenarioVersion`、完整固定 config、`seed`、action 序列與分支關係。首版無隨機行為；仍記錄 seed，並註明目前未消耗。未來若引入亂數，須鎖定 PRNG 規格與呼叫次序、升模型版本，禁止使用 `Math.random()` 或牆鐘。

重播以 manifest 的初始設定重新執行 transition；匯出快照最多作診斷，不作權威輸入。相同模型版本、設定、seed 及 action 序列，必須產生相同 state、reason code、event 順序與 readouts。文字文案可獨立有內容版本；若聲稱逐字回放一致，也須鎖定該版本。

觀看過去只移動 cursor，不改模型歷史。從過去採取新 action 建立新分支，保留原分支，記錄 `branchId`、`parentBranchId`、`forkActionIndex`。首版分支 ID 依本 run 的單調 counter 產生，不取牆鐘；初始分支為 `b0`。分支 action 只存分歧後尾段，重播先展開父分支前綴。不得產生環、指向未來或不存在的父節點。對照時明示兩分支共同前綴與不同干預。

`forkActionIndex` 表示父分支上**已執行完該 action** 的狀態，父前綴包含該節點；`0` 表示初始狀態且前綴為空。它必須屬於指定父分支的展開路徑。例如 b0 已有節點 1、2、3，在節點 1 之後另開 b1，新 action 取得 4、5；b1 路徑為 1、4、5，b0 仍為 1、2、3。新分支開始的業務狀態只能由父前綴重算。

manifest 保存每個 action 節點的原始索引、參數、所屬分支及其事件索引序列；重播使用保存的索引作識別，不重新從 1 編號。實際事件內容由 transition 重算，必須與紀錄的事件數量及順序相符；保存的事件內容只作對照，不驅動模型。匯入時驗證 action／event 索引在整個 run 唯一、每個分支路徑遞增、父前綴共用節點只有一份；新的配置計數器由已驗證的最大索引加一產生。只重播 b1 也保留 1、4、5 及原事件索引，無需為不存在於該路徑的節點補動畫或假 action。

提案限制每個 run 最多 200 個**唯一 action 節點**（共用前綴只計一次）、10 個分支。達上限明確阻擋新 action／分支並提供匯出或重設，不自動刪舊歷史。cursor 操作不計入業務 action；預測／解釋存在分離的活動紀錄。

匯入時驗證 schema、版本、大小／節點上限、參數範圍、分支有向無環關係及 action 的 token。錯版不可自動按新語義重播；需明確拒收並說明支援版本。匯入不是執行任意 JavaScript，也不讀取檔案內的 URL。

token 的匯入驗證檢查型態與格式，不預先移除語義上過期的 ACK。合法格式的 ACK(A1) 若在該重播時點已失效，仍須交給 transition，產生相同的 `STALE_ATTEMPT` 事件並保留於歷史；不能為了得到全成功路徑而丟掉被拒絕的 action。

## 6. 畫面與學習活動

以 2D 拓撲呈現 queue、consumer、業務資料庫；右側顯示已提交點數、暫存效果、處理標記、attempt ID、租約及邏輯時間。時間線顯示 before／after、規則、拒絕原因與來源標籤。圖上的動畫只能是這些事件的呈現，不是另一個隱藏模擬器。

| 階段 | 學習者行為 | 系統留下的證據 |
| --- | --- | --- |
| Predict | 執行前選擇最終點數，寫出 commit／ACK 的預測理由 | 題目版本、初始模式、預測與是否跳過；答案在提交或主動略過前不揭露 |
| Intervene | 單步、選故障點、重送或比較分支 | 真 action、前後狀態及干預位置；預測不被結果覆寫 |
| Explain | 指出哪一步持久化、哪一步尚未 ACK，以及重送如何改變效果 | 學習者解釋與可定位事件；由固定 rubric 評估 |
| Transfer | 在未看過的文案與順序中判斷相同邊界 | 陌生題答案、因果理由及誤解；不以點擊完成或動畫觀看代替理解 |

教學解說與操作提示採固定繁中模板；持續 LLM 呼叫不是 MVP 依賴。若日後加入自由文字評分或解說生成，須另定資料傳送、品質驗證與退出方式，不能改寫模型真相。

播放、暫停、單步、回到過去、重設與分支皆可鍵盤操作；焦點清楚，狀態不只靠顏色。`prefers-reduced-motion` 下保留所有資料、操作與文字，停止非必要動態；窄畫面可分區排列。沒有閒置自動導覽；手動停止後必須手動恢復。預測與解釋只保存在本機 run；清除／匯出由學習者明確操作，首版不加入追蹤。

## 7. 重用邊界與技術取捨

既有 [Middleware Observatory README](../middleware-observatory/README.md)、[SDD](../middleware-observatory/SDD.md)及[adapter v1](../middleware-observatory/docs/model-contract.md)是重用評估依據，核對版本為 `5d7fcfcf3811235a18c562ad4933d43f2d0bcde8`。該 lab 已含 Kafka `offset-replay`，本題不可被包裝成首次發明的重送展示。

| 契約點 | 現有能力與差異 | 實作前決策 |
| --- | --- | --- |
| 純模型 | 現有 `initialState()`／`transition(state, actionId)`／`view(state)` | 維持純 JSON 與不改輸入；評估參數化 action 是否需局部 adapter envelope |
| token／設定 | 現有操作以 action ID 為主 | 保證 ACK 的實際 attempt token 寫入紀錄；不可重播時偷換最新 token |
| 狀態投影 | 現有 metrics、nodes、edges、事件 changes | 優先適配；來源標籤、暫態／持久態與活動紀錄可能需附加結構 |
| 歷史 | 現有可回退；從過去干預移除未來，最多 200 操作 | 本方案希望保留分支樹，須評估獨立回放外殼或契約演進，不宣稱現成支援 |
| 匯出／版本 | 現有 JSON 操作紀錄 | 查核實作後再決定能否承接版本與 schema；本輪不作相容保證 |
| UI | 現有中間件機櫃及 inspector | 可借互動模式，不重做 Kafka UI；教學活動與來源標籤需另設計 |

調查須交付一張可定位原始碼及測試的相容性表，列出可直接沿用、需 wrapper、需變更與不採用的項目。先選最小範圍策略；本次無共享套件，禁止為假想重用先抽庫。若需改既有 engine／contract，先評估所有 consumer 的回歸範圍並另定實作工作。

| 選擇 | 理由與代價 |
| --- | --- |
| 原生 ES modules | 模型可在瀏覽器與 Node 測試直接使用；首版不依賴框架或 bundler，需自行維持清楚模組邊界 |
| 2D SVG 優先 | 元件少，便於可點選元素、文字、鍵盤焦點與狀態追溯；若改 Canvas，須另保留可存取 DOM 資料與操作 |
| 整數 logical time | 結果與幀率無關，容易重播與邊界測試；不模擬真實網路時間分布 |
| 固定模板解說 | 原因與模型事件一致、無服務依賴；不承諾自動理解任意自由文字 |
| 本機合成資料 | 可重現且無私人系統依賴；不能據此證明實際 broker 整合或性能 |
| 鎖定實作環境 | 啟動 runtime 工作時記錄確切 Node／瀏覽器版本，若新增測試套件則提交 lockfile 與來源；目前不虛填未安裝版本 |

## 8. 風險、驗證與下一步

逐層驗證及五案例精確序列見[驗證計畫](docs/validation-plan.md)。主要風險是 queue 的設計設定被誤讀成所有產品保證、保留分支與現有 engine 不相容、圖與數字雖一致卻規則錯誤，以及學習者只記住 10／20／0 而沒有理解持久化邊界。

下一階段需另獲 runtime 範圍指示，先完成 adapter 相容性評估及固定教學題目，再建純模型、重播引擎與最薄的 2D 介面；各層過關才往下一層。真人題目及 rubric 必須在試用前鎖定，不以實驗後修改門檻使結果通過。

slider-crank／Jansen linkage 仍是後續候選。啟動時須另外定義幾何座標、可解域、分支選擇、奇異點、浮點允差、參考解與物理近似；顯示「無解／超界」而非硬 clamp。3D、引擎性能、空氣動力、音效／音樂及部署都不是此方案自動授權的下一步。
