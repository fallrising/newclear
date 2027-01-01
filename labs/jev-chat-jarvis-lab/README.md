# Jev Chat 工作流 Lab

把 [Jev Chat for Mac](https://github.com/jev-chat/jev-chat-jarvis-mac) 的觀測、決策、候選與回寫責任拆開，
用可重播實驗檢查「舊結果會不會寫錯對話」、「政策拒絕是否真的沒有呼叫 provider」與「上游 context 如何處理引用和斷層」。
預設全是合成資料和記憶體物件；唯一直接執行的上游程式是固定版本的 `chat_context.py`。

## 一段命令開始

在 newclear checkout，使用 Python 3.11+：

```bash
cd labs/jev-chat-jarvis-lab
make demo
make check
python3 -B lab.py demo --json
```

不需要 pip 套件、模型、網路、macOS 或 API key。`make demo` 印出 `SYNTHETIC` 和六項 `PASS`；
`make check` 先驗證三個原始來源檔，再執行 20 個契約測試。這些通過項目是程式行為證據，不能解讀為 AI 意圖分類準確率。
執行結果與未驗證項目見 [evidence](docs/evidence.md)，驗收範圍見 [SUCCESS](SUCCESS.md)。

| 實驗 | 你可以觀察到什麼 |
| --- | --- |
| 正常建議 | 只有明確批准的投影進入 provider；原始訊息與背景不隱式附加。 |
| 政策拒絕 | 未知意圖、缺欄、NaN／Infinity、未批准投影與錯誤目的地都在呼叫前拒絕。 |
| 過期結果 | 換輸入、上下文 revision、應用或對話後，舊建議拒收；相同文字不會跨對話復用。 |
| 草稿採用 | 保留既有合成草稿，確認目標與 revision，寫入後完整讀回比對。 |
| 真上游 context | 引用保持背景標記、未知斷層不拼成連續歷史，正文加 context 共享 8192 字元預算。 |

## 工作流合約與擴充點

`workflow.py` 是此 Lab 的原創實作。`Observation` 把應用、會話、原文、背景與 context revision 綁成不可變快照；
每次觀測都產生新 epoch。`Projection` 必須綁定該快照、包含批准狀態及目的地。
`Workflow.request()` 先檢查時效與政策，再將**只有投影文字**交給 `Provider.generate()`；返回後再確認時效。
事件紀錄只留事件碼和 epoch，輸出不附上原文、投影或例外正文。

這裡的批准布林值由合成 fixture 提供，是供整合者實作 UI 批准流程的契約，沒有冒充真實使用者授權。
`confidence >= 0.65`、`risk <= 6` 只是明示的實驗門檻；意圖和分數都不能自行建立批准。
未知、缺欄或非有限分數一律回 `review`。候選 provider 預設只接受 `synthetic://candidate-provider`。
若要接真 provider，先定義允許目的地、投影建立與批准來源，再替換介面；本輪沒有雲端 adapter。

`Workflow.apply()` 檢查目標身分、讀取既有草稿、在寫前重驗時效及身分，最後讀回整個預期值並再次驗證。
其 adapter 假設是**固定目標、串行採用**；這不是外部 UI 的原子交易。真 UI 在最後檢查和寫入之間仍可能變動，
必須由未來平台 adapter 解決。讀回失敗回報未確認，不自動重試，也不承諾 exactly-once。
latest-wins 僅適用這種 UI 建議，沒有持久工作佇列、crash recovery 或保證處理每個中間輸入。

所有 CLI 命令加上 Python socket audit hook，阻止意外 Python 網路呼叫。這是 accidental-network guard，
不是 OS sandbox；不能用來承諾任意本地原生套件絕不連網。預設程式只用標準函式庫，也不載入本地模型依賴。
上游 `Conversations` 在 demo/tests 都傳入臨時檔路徑，不使用它的 home 目錄預設值。

## 選用：已準備的本地 decider

`local_decider.py` 是有實際 forward 實作的實驗 adapter，採用官方 plain prompt 的 Context／Question／Options 格式，
只取最後可信 `Answer: (` slot 後的 A–H next-token logits，轉為選項分布。使用者原文裡的 `Answer:` 不參與 slot 搜尋。
本輪未下載或執行真權重；測試用替身驗證載入參數及 slot 邊界，不驗證 Transformers 實際相容性、品質或效能。

### 模型與環境準備

此步由你另外在可下載模型的環境執行；Lab 本身不會下載。參考模型固定為：

- 模型：[Mapika/decider-2b](https://huggingface.co/Mapika/decider-2b)
- 參考 revision：`7614a6c7ea5a047aa7d7bcfb1a0015469381c3e3`
- 上游模型卡與 [`decider.infer`](https://github.com/Mapika/decider/blob/main/decider/infer.py) 是安裝和支援裝置的來源。

以下是獨立 venv 的人工準備範例，**沒有在本輪安裝或執行**。依賴範圍是嘗試入口，不是經驗證的 lockfile；
請按模型卡確認你的 PyTorch、Transformers 及裝置環境。模型卡另列 `flash-linear-attention`，裝置／平台的適用性仍須真機確認。

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install torch 'transformers>=5,<6' safetensors accelerate huggingface_hub
hf download Mapika/decider-2b \
  --revision 7614a6c7ea5a047aa7d7bcfb1a0015469381c3e3 \
  --local-dir models/decider-2b \
  --include '*.json' '*.safetensors' '*.model'
```

也可把既有本地目錄帶來使用；至少要有 `config.json`、`tokenizer.json` 與 `model.safetensors`，
或完整 safetensors index 和所有 shards。`.bin` 權重不接受，repo ID／URL 不當作模型路徑使用。
`decider_config.json` 若宣告非 plain layout，明確拒絕，避免套錯格式。
上述 reference revision 是準備指引；adapter **不對本地目錄做模型 hash 認證**，輸出會明寫
`user_prepared_local_directory_not_hash_verified`。

### 執行真推論

```bash
python lab.py judge \
  --model-dir models/decider-2b \
  --input-file fixtures/intent.txt \
  --device cpu
```

此命令只讀你指定的文字檔，不讀聊天應用。輸入最多 4096 字元；實際 tokenize 後也檢查最多 4096 tokens 和模型 context 上限。
CPU 使用 float32；`--device mps` 是另行選用的 float16 實驗路徑，**尚未驗證**，沒有移植官方 MPS patch。
載入時強制 `local_files_only=True`、`trust_remote_code=False`、`use_safetensors=True`，並先設定 HF offline 環境。
缺依賴、檔案不完整、無 MPS 或載入失敗會給安全的 stage error，不下載、不改用雲端、不降級讀 `.bin`。

輸出 JSON 包含八種意圖的 `probabilities`、最高分 `confidence`、`tokens`、`forward_ms`、裝置與模型參考 revision。
時間只量測 forward 與結果搬移，不含載入和 tokenize。預設 `--temperature 1.0`；分布明示 `calibrated: false`，
不能拿最大 softmax 當可信率。命令只做意圖實驗，`risk: null`，因此不能直接滿足工作流的完整政策輸入。

固定 Jev repo 的舊 Judge 與目前模型卡 v12 並非同一測試環境；本 adapter 也不是官方 `Decider` wrapper 的完整復刻，
沒有其多 slot、schema cache、溫度校準與 MPS patch。真權重、CPU／MPS 相容性及有效性都留待你以指定環境驗收。

## 檔案與來源

| 檔案 | 用途 |
| --- | --- |
| [SDD.md](SDD.md) | 範圍與固定 AC |
| [SUCCESS.md](SUCCESS.md) | 目前通過和仍待驗證的條件 |
| [workflow.py](workflow.py) | 原創觀測、政策、候選與合成草稿契約 |
| [lab.py](lab.py) | demo、原始碼驗證與選用 judge CLI |
| [local_decider.py](local_decider.py) | 本地模型載入與單一可信 slot 推論 |
| [tests/test_lab.py](tests/test_lab.py) | 20 個離線契約測試；模型案例明確用替身 |
| [upstream/README.md](upstream/README.md) | 固定原始碼、MIT 授權、NOTICE 與來源 manifest |
| [docs/evidence.md](docs/evidence.md) | 實際命令、結果及未執行範圍 |
| [docs/tasks/BOARD.md](docs/tasks/BOARD.md) | issue 1365 的工作與交接狀態 |

Jev 原始來源固定在 [`cbf6fe45aedbe78652c46fe87357ae4761dd9a79`](https://github.com/jev-chat/jev-chat-jarvis-mac/tree/cbf6fe45aedbe78652c46fe87357ae4761dd9a79)。
我們保留原始 MIT LICENSE 和 NOTICE，沒有 vendor `builtin.py`、外部訊息中轉或 macOS 操作程式。
Mapika 的選項 slot 格式參考官方 [`prompt.py`](https://github.com/Mapika/decider/blob/main/decider/prompt.py)；
這是實驗 adapter 的設計依據，不是已達成真模型相容性的聲明。

本元件 `Status: partial`、`mainline: incomplete`、`usable_tag: none`。離線 Lab 的交付、合併與驗證紀錄見 [PR #1366](https://github.com/fallrising/newclear/pull/1366)。真模型驗收仍待完成，沒有部署或發版。
