---
project: labs/virtual-office-lab
purpose: 以隱私最小化的公開狀態投影呈現多 Agent 虛擬辦公室
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-01
source_commit: 1919839989c28f2c1790f82c51222d916312fd80
---

# 主線驗收

## 主線與範圍

完整目標是可公開訪問的 Three.js 辦公室、真實 Agent 上報、持久化與清楚標示的示範。T-0008 交付本機工作室；owner 決定正式部署另行批准。現有 [SDD](SDD.md) 的完整產品範圍、[部署與恢復關卡](docs/RUNBOOK.md) 繼續適用。

## 驗收條件

| ID | Given/When/Then | 狀態 | 證據 |
| --- | --- | --- | --- |
| AC-01 | Given owner 抽象流程，When 接手者閱讀 SDD，Then 可確認六步流程、八狀態、佈局、隱私及既有平台邊界 | passed | [SDD](SDD.md)、[M0 review](docs/evidence/m0.md) |
| AC-02 | Given Node與合法設定，When CLI向實際loopback HTTP handler上報，Then狀態更新且自由摘要不出現在wire、80字限制與有界重試可驗證 | passed | [CLI tests](tests/cli.test.mjs)、[本機結果](docs/evidence/m0.md)；不是provider驗收 |
| AC-03 | Given Workers SQLite DO，When併發更新及重啟，Then版本、限流、去重與狀態持續且不丟更新 | passed | [真 workerd 重啟、CAS、去重與限流](tests/workerd-smoke.mjs)，T-0008 本機重跑通過 |
| AC-04 | Given任意具執行權限的Agent，When使用交接提示詞，Then有明確輸入、佈局、實作順序、上報方式與授權邊界 | passed | [完整提示詞](prompts/grok-bot.md)、[RUNBOOK](docs/RUNBOOK.md)；人工文件檢查，非模型執行驗收 |
| AC-05 | Given新元件與任務認領，When提交Draft PR，Then索引、必要CI、遠端SHA與回讀可追溯 | passed | [T-0001 合併 SHA、CI 與遠端回讀](docs/tasks/BOARD.md)；[PR #837](https://github.com/fallrising/newclear/pull/837) |
| AC-06 | Given live或明示demo狀態，When瀏覽3D辦公室，Then八狀態、協作、stale、斷線、夜間overlay、無障礙與安全文字呈現正確 | passed | [Firefox 本機驗證與截圖](docs/evidence/local-office.md)、[真 Chrome CI](https://github.com/fallrising/newclear/actions/runs/46663095534)，包含 WebGL、手機 viewport、文字備援與 reduced-motion |
| AC-07 | Given一個真實Agent執行端，When執行無敏感的已授權任務，Then開始、執行、完成由hook實際上報且可由畫面觀察 | passed | [Claude Code 原生 hook](docs/CLAUDE.md)、[真宿主與畫面逐筆對照](docs/evidence/local-office.md) |
| AC-08 | Given owner批准公開環境，When空白正式namespace部署並重啟／復原／撤權，Then公開狀態正確、秘密不洩漏、demo不污染live | pending | 正式環境、公開部署、恢復與撤權均待 owner 另行批准；[關卡](docs/RUNBOOK.md) |

## 本次開發範圍：T-0002

補強 AC-03 真 local workerd／SQLite 重啟後的去重與限流證據：填滿 12 次配額後重啟，相同事件可安全重送、同 ID 不同內容回 409、新事件仍回 429，拒絕與重送不改公開狀態。使用真實分鐘窗口，不替換 runtime 時鐘。Node 28 項測試、真 workerd、索引與 success contract 檢查均已通過，見[本輪證據](docs/evidence/m1-persistence.md)；完整 M1 的真 Agent 接入及 AC-06～08 仍未完成。

## T-0003 開發範圍

新增 opt-in `office-run` 命令生命週期 adapter：開始上報 terminal，正常退出上報 done，失敗上報 error；不擷取或上傳命令與輸出。開始上報失敗不得啟動命令，最終上報失敗不得回傳整體成功。35 項 Node 測試及真 workerd 命令上報已通過，包含實際子程序與憑證隔離，見[本輪證據](docs/evidence/m1-lifecycle.md)；這不是原生 Agent hook、瀏覽器觀察或完整 AC-07 驗收。

## T-0004：取消處理

已驗證 SIGINT/SIGTERM 轉送、5 秒後強制終止、取消後上報 error 而非 done，以及正常退出後清理 signal listeners。39 項 Node 測試、真 workerd 與全倉檢查通過，見[證據](docs/evidence/m1-cancellation.md)。使用真子程序測試，不以原生 Agent hook 或前端驗收代稱。

## T-0005：長命令 heartbeat

每 5 分鐘固定 terminal 上報、不傳命令內容；單一 in-flight，結尾等 heartbeat 完成再送 done/error。驗證慢請求無重疊、結尾不被晚到 heartbeat 覆寫、上報失敗可見且不重跑命令。43 項測試、真 workerd、全倉檢查通過，Claude Opus 5.5 二輪 review 無 blockers；[證據與審查範圍](docs/evidence/m1-heartbeat.md)。完整 AC-07 仍 pending。

## T-0006：呈現模型

建立 renderer-neutral 純函式供未來 Three.js／文字 fallback 共用。AC-06 子範圍：八狀態、stale 保留 alert、互相同意協作才移動、固定排序座位、夜間 overlay 預設關閉且不遮蔽警示。48 項 Node tests、索引與模型 review 通過，見[介面與證據](docs/PRESENTATION.md)；未實作瀏覽器／WebGL／移動路徑，不把此基礎視為完整 M2 或 AC-06 完成。

## T-0007：文字 fallback 頁面

實作本機唯讀頁、單一 in-flight polling、隱藏暫停、jitter/backoff、斷線與上次成功標示及安全文字呈現。51 項 Node 測試與實際 Chrome smoke 已通過，見[證據](docs/DASHBOARD.md)；未實作 Three.js、相機／路徑與完整瀏覽器狀態矩陣，完整 AC-06 保留 pending。

## 現況與缺口

設計、變更與執行證據見 [本輪驗證紀錄](docs/evidence/local-office.md)。本機進入點與必要條件見 [README](README.md)，公開入口、正式 namespace 的恢復及撤權仍待正式環境驗收。

## 啟動與驗證

依 [本機使用說明](README.md) 執行 npm ci、build、check、test，以及真實 workerd 和瀏覽器驗證。

## 可用版本

`usable_tag: none`。本次不是release或deploy。只有全主線AC、必要CI／審查、合併及owner批准後才可建立annotated usable tag；不得移動或force覆寫tag。
