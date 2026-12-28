# Alma lab — 固定版本的離線 harness 實驗

來源是 owner 直接指示：將 `https://github.com/yetone/alma` 放入 newclear 作 lab。
本輪 M1 是可重跑的原碼實驗與架構研究；不承諾完整 Alma 安裝或平台整合。

## 問題與範圍

1. headless CLI 如何選擇 command、port、data directory，明確參數如何覆蓋環境設定？
2. subagent 耗盡 step budget 時，如何保留 final report，避免空結果被誤認為成功？
3. 串流 message、舊 server snapshot、cache metadata、optimistic message 和刪除事件如何合併？

固定上游 `33f2be8e8e49b757c16cc49e7852f2dab109e00c`（0.4.3155）。
只納入三個原始 TypeScript 模組與 MIT LICENSE，逐檔記錄 SHA-256 與 Git blob ID；
執行前先驗證所有 bytes，再以 Node 24 原生 type stripping 載入原碼。
不重寫 Alma 的邏輯；fixture 只提供合成輸入和預期可觀察結果。

## 本輪驗收

| AC | Given / When / Then | 方法 |
| --- | --- | --- |
| AC-01 | Given 固定來源與授權，When 執行 lab，Then 先核對所有 vendored bytes，變動拒跑，保留 MIT notice。 | lock、來源 hash 核對及變動負例 |
| AC-02 | Given 合成 argv/env，When 呼叫真正 parseArgs，Then 預設值、顯式覆蓋與錯誤回報可重現。 | CLI scenarios |
| AC-03 | Given 不同步的 live/cache/snapshot，When 呼叫真正 ledger，Then 保留新訊息、允許權威移除、合併 optimistic row 並阻止 tombstone 復活。 | ledger scenarios |
| AC-04 | Given step limit 或空 subagent 回覆，When 呼叫上游 budget/report helpers，Then 最後一步保留報告、空結果標示 INCOMPLETE。 | subagent scenarios |
| AC-05 | Given 完整 checkout，When 跑 lab、索引、CI 與獨立審查，Then 有來源、命令與實際結果，沒有把局部實驗當完整產品驗收。 | tests、evidence、PR |

## 資料與失敗

輸入都是本機合成訊息，不讀真對話、HOME、provider key 或 CLI session。
runner 輸出 JSON（source pin、Node version、scenario ID／觀察值），不記錄秘密。
hash 或 assertion 失敗即非零退出；不靜默改 pin、不自動下載或安裝依賴。
以固定時鐘重現 race ordering；不是重演實際網路時序。

## 邊界與後續

不啟動 server／GUI／relay／browser／agent，不開 socket、不呼叫模型、不全域安裝。
這是經核對的純函式實驗，不是敵意程式碼 OS 沙箱；Node type stripping 也不等於 typecheck。
threadStateLedger 是 UI 記憶體狀態，不是持久化 checkpoint，不能證明換機恢復。

後續若要試完整 headless server，另以新工作區安裝固定來源與依賴，
驗證資料隔離、`ALMA_TOOL_APPROVAL=deny`、loopback API 與 synthetic provider，
再決定是否需要 GUI／真模型／外部 agent 整合；本輪不執行這些階段。
