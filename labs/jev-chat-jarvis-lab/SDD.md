# Jev Chat 工作流 Lab 技術設計

## 需求依據與範圍

使用者要求在 newclear 建立可測試的 Jev 聊天助手學習實驗；工作引用為
[issue 1365](https://github.com/fallrising/newclear/issues/1365)。本設計把前次原始碼分析轉成
可觀察的工作流實驗，並提供明確選用的本地決策模型入口。

本輪實作：Python 3.11+ 標準函式庫的合成工作流、上游原始 context 模組、離線測試、
本地模型 adapter 與操作說明。不讀取真實聊天，不操作 macOS UI，不發送訊息，
不連雲端 provider，不承諾模型品質或生產可用。

## 合約

1. `Observation` 是不可變快照：應用、會話、輸入內容、上下文與其 revision 綁定單調遞增 epoch。
2. 決策輸入須完整且有效；未知意圖、缺欄、非有限數字均進 `review`。分數只能使政策更保守，不能授權。
3. `Projection` 必須明確批准、綁定快照及目的地；只有投影文字會交給候選 provider。
4. 政策檢查在 provider 呼叫前；拒絕時 provider 呼叫數為零。預設目的地僅為合成記憶體 provider。
5. 生成返回後再次確認 epoch，過時結果不得採用。latest-wins 僅適用建議，不是可靠任務佇列。
6. 模擬填入在讀取前、寫入前和讀回後檢查目標身分與 revision，驗證完整讀回值。固定目標／串行 adapter 假設不等同 OS 原子寫入；不自動重試，也不宣稱外部系統的 exactly-once。
7. 事件紀錄只留事件碼與 epoch，沒有訊息、投影、候選、例外正文。
8. 本地模型入口只接受既有目錄，以 local-files-only／safetensors 載入；不自動準備模型。

`workflow.py` 是原創合約實作；`upstream/chat_context.py` 保持固定來源原始 bytes。
`local_decider.py` 是獨立的實驗 adapter，使用可信尾端選項 slot 的 next-token logits。
合成 decision 由 fixture 提供；真模型命令只評估意圖，不把缺少的風險數值偽造為低風險。

## 固定驗收條件

| AC | Given / When / Then |
| --- | --- |
| AC-1 | Given Python 3.11+ 且無額外套件，When 執行 `make demo`，Then 合成正常建議、拒絕、過期及讀回情境給出可讀結果，JSON 模式保留 synthetic 標記。 |
| AC-2 | Given 舊快照或正在執行的 provider，When 輸入、上下文或會話改變，Then 舊結果拒收；不同會話的相同文字仍隔離。 |
| AC-3 | Given 不完整決策、未批准投影或非允許目的地，When 要求生成，Then 回 review 且零 provider 呼叫；合法呼叫只收到明確投影。 |
| AC-4 | Given 固定上游原始檔，When 檢查來源及跑 context 案例，Then hash／byte 數／Git blob 一致，引用、未知斷層與 8192 字元預算符合原碼行為。 |
| AC-5 | Given 已由使用者準備的本地模型，When 明確執行 `judge`，Then 只以本地檔載入，輸出意圖分布與推論時間；缺目錄／依賴明確失敗，不下載、不呼叫雲端。真權重與 MPS 需另外實測。 |
| AC-6 | Given 可交接的 Lab，When 從 README／SUCCESS 開始，Then 可找到命令、限制、來源、任務、測試證據與根 CI。 |

## 驗證與限制

本地必要命令：`make check`、`make demo`、`python3 lab.py demo --json`。
root 整合後執行 repo 索引、staged whitespace 與 workflow 驗證；根 CI 不下載模型。
真正的 transformer 載入、語義品質、記憶體使用及 MPS 行為不以替身測試代替。
同一個問題初次失敗後，最多兩次有新假設的修正；保留未跑與失敗的原因。

## 來源

- newclear 治理與既有規範基準：`6a4934d261570ccf52f9047fc4be1837946752d5`。
- 上游 Jev Chat：`cbf6fe45aedbe78652c46fe87357ae4761dd9a79`；逐檔證據見 [manifest](upstream/manifest.json)。
- Mapika 本地模型固定候選：`7614a6c7ea5a047aa7d7bcfb1a0015469381c3e3`；此版本不同於上游舊實測環境，不能套用其準確率。
