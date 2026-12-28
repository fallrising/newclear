# DeepSeek Harness lab — M1 離線機制實驗

Owner 直接要求將 `deepseek-ai/deepseek-harness` 放到 newclear 作可執行 lab。
本輪先固定版本，直接執行上游原碼，研究工作結算、輸出保留與本機檔案保存。

## 實驗問題

1. 如何從 session events 區分已執行、認領後中斷，以及尚未執行就被取消的輸入？
2. job output 被限量保留後，UTF-8 文字、絕對 byte offsets、resume 與 loss 訊號如何表達？
3. JSON storage 的 atomic replacement 如何在本機寫入、正常重開與失敗時保持完整檔案？

固定上游 master commit `a27af8b2726eccfcbdbffc1c79b5100248bb81bc`，版本0.4.0-rc.1。
只複製三個未修改的 MIT 模組及 LICENSE：`core/agent/consumed-work`、
`jobs/jobs-local/ring`、`storage/storage-json/atomic`。完整原始路徑見 lock。
Node24.22.3 原生 type stripping 執行；不安裝完整 monorepo dependencies。

## 驗收

| AC | Given / When / Then | 方法 |
| --- | --- | --- |
| AC-01 | Given 固定 pin 與 MIT 來源，When 啟動，Then 全部 bytes 與 Git blob 符合 lock，污染拒跑。 | 來源核對、負例、LICENSE |
| AC-02 | Given 合成 session log，When 呼叫上游 work fold，Then 正確區分 consumed／dropped work，逐事件與整段 replay 一致。 | 真 consumed-work 模組 scenarios |
| AC-03 | Given 合成 Unicode job output，When 上游 ring 超過 retention cap，Then offsets 保持絕對值，保留有效文字，回報 loss 與 resume offset。 | 真 OutputRing scenarios |
| AC-04 | Given 新 temporary directory，When 上游 atomic writer 寫入、替換、正常重讀或失敗，Then 讀到完整資料並清理 owned temporary files。 | 真 filesystem I/O；不以 fake writer 代替 |
| AC-05 | Given 完整 checkout，When 跑回歸、索引、CI、獨立審查及 PR，Then 有可追溯的結果與限制。 | 本機及遠端 gates、evidence |

## 資料與失敗

events／output／JSON 都是合成資料；每輪 filesystem 情境使用新 temporary directory，
測完回收；不讀個人 DSH_HOME、session、provider keys 或模型設定。
報告只留 pin、runtime、scenario ID 與合成觀察值，不留主機、絕對暫存路徑或 PID。
先核對全部上游 bytes，再 import；hash 或 assertion 失敗即非零退出。

## 邊界與後續

這是三個上游機制的原碼實驗，不是整個 Cordis plugin runtime、agent loop、
CLI、Web/Desktop、LLM、工具執行、sandbox 或 Session persistence provider 的驗收。
consumed-work 的輸入不是完整 session schema 驗證；OutputRing 是記憶體結構。
atomic writer 的正常重開不證明斷電窗口、跨機恢復或多 writer 協調。
本輪不測安全漏洞、密碼學、不部署、不發布、不付費。

後續可在獨立工作區準備完整 pinned build，使用明確的 profile、isolated DSH_HOME
及 synthetic model adapter 驗證插件組合與 session resume；不把本輪結果代替該驗收。
