# Virtual Office 任務板

## T-0010 — 本機 Claude Code 與 Codex CLI 互動工作階段

目標為一次明確啟用後，使用者以原本的命令開啟本機 TUI。同一前景 session 可上報多次提示、完成與中斷。保留宿主終端操作與原有權限、既有 print/exec 及其他席位；公開資料沿用固定類別。驗收採用兩個宿主各自的真 PTY、連續兩輪及中斷、唯讀 office 狀態、回歸測試與獨立審查。沒有額外付費或公開部署。
基準 `cbcd544dc60a01c8e9bf66384f56d4927b870b03`。採用 `fallrising/kernel@42eb4c0f40249d03673cbdc83f6e01b76842808c` 的 `agents/cli-workers/skills/cli-team/references/owner-routing-prompt.md`。主控整合並做 PTY 驗收，GPT-6.2-Sol 葉節點分別處理兩個宿主與互動入口，Claude Code 獨立審查。各自隔離工作區，深度一，無再分派。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0010-1 | 本機互動啟用、兩種宿主完成及中斷的可信狀態 | AC-07 | done | 2026-12-01T19:19:56Z | 2026-12-01T19:42:58Z | 2026-12-01T19:43:32Z |

真 PTY 使用普通 `claude`、`codex` 分別開啟同一個持續工作的終端。兩種宿主各完成一道無工具問題、中斷下一輪，然後在原 session 成功完成新問題。Tailscale `/state` 依序上報 thinking、done、thinking、error、thinking、done，並逐次核對兩個模型各自的原生回覆。Claude Code 實測版本 2.1.333、Sonnet 5.5（Pro），Codex CLI 0.172.0、GPT-6.2-Sol（ChatGPT 登入、read-only）。Claude 另一個原生選擇提示實測 waiting / needs-you，按 Esc 後 office 改為 error；Ctrl-Z 與 fg 在原生及接入兩條路徑都能暫停和繼續。Codex 依釘選上游 `openai/codex@3d86e43b075adeba2193ec5c22ac92f55afd82e6` 的 app-server turn 及 approval 協定辨識狀態。現有八狀態使用 error 表示沒有正常完成的一輪。

首次 Codex 提問還會在不同的暫時 thread 自動產生標題。已在真 PTY 重現並過濾這些內部回合：單一無工具前景提示只增加兩次 revision（thinking、done）；中斷及恢復各自再增加兩次。Claude Code Opus 5.5 獨立審查接受核准恢復、等待時中斷、按輪標記回報失敗及這項過濾修正。經 owner 授權，本機 Bash 保留原設定並於新終端自動啟用；普通命令各自取得真實模型回覆。每個席位的連線只在前景終端工作時維持。

[PR #1333](https://github.com/fallrising/newclear/pull/1333) 於 2026-12-01T19:42:58Z 合併。已回讀遠端 main 的合併提交 `69c32ac4f7547f905e21ed9d606422c648ac3a53`。104 項 Node 測試全部通過；[Office CI（Chrome、workerd）](https://github.com/fallrising/newclear/actions/runs/46728973549) 與[全倉驗證](https://github.com/fallrising/newclear/actions/runs/46728973627) 均通過。

## T-0009 — 本機已安裝的 Agent

範圍為本機 CLI、唯讀 Tailscale 辦公室及文件。Claude 保留現有原生 hook；新增可追溯的本機宿主入口與明確座位，每個名額有獨立憑證。區分原生事件、程序開始／結束、從未上報與模型實測，不傳輸命令、回答或憑證。既有四席示範及既有資料需相容。正式部署仍待另行批准。
基準 `1c93d8f81b579f518d24795f3467903c01d98ec7`；主控採用 `agents/cli-workers/skills/cli-team/references/owner-routing-prompt.md` 於 `5be3bff146e455506bef9ca2ae10ab840aaa1504`。GPT-6.2-Sol 葉節點各自負責宿主、CLI 及席位的有界工作，Claude Code 獨立審查行為變更。每位一個工作區、禁止再分派，單次工作與審查設時限；現有登入可實測才標記為真實模型已驗證。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0009-1 | 本機宿主入口、真實工作與公開狀態對照 | AC-07 | done | 2026-12-01T18:30:58Z | 2026-12-01T18:57:30Z | 2026-12-01T18:57:33Z |
| T-0009-2 | 各自座位及狀態來源可辨識，既有配置相容 | AC-06 | done | 2026-12-01T18:30:58Z | 2026-12-01T18:57:30Z | 2026-12-01T18:57:33Z |

驗證採用 Node 測試、真本機 workerd、實際宿主與唯讀頁面、場景瀏覽器與全倉索引、獨立程式審查及 GitHub CI。

本機驗證使用已有訂閱或官方零價模型。Claude Code 的 Opus 5.5 審查和 Codex CLI（GPT-6.2-Sol）均有原生完成事件；Codex 真實執行一次無害命令，依序顯示思考、終端與完成。Antigravity（Gemini 4 Neon High）與 Pi（OpenCode Go Beam Free）都收到指定的純文字回覆，畫面顯示程序退出。Pi 的另一個候選模型遭服務端拒絕時，CLI 仍以 0 退出，因此程序席位單獨標示退出碼。OpenCode 已上報程序失敗，免費候選分別出現服務錯誤、認證 401 或逾時。Cursor 已登入且通過隔離前置檢查，訂閱內可用額度未確認；Grok CLI 隔離前置檢查通過但未登入。兩者本輪均無模型請求。

79 項 Node 測試、語法、建置、全倉索引與真實 workerd 通過，包含原名冊資料保留及 Grok 專用憑證隔離。Firefox WebGL 驗證手機寬度七席可見。Claude Code 獨立審查指出 Grok 歷史名冊與 CLI 憑證須分開，修正採用專用公開 ID 跟 token，複審通過。

桌面與手機實拍由主控依 owner 指定檢視。Neon 已完成純文字模型驗證；其 headless 圖檔權限拒絕讀取，未採用其畫面審查結果。額外補上標籤最大距離、空間不足時的清單連結，以及 390px / 240px 的瀏覽器回歸。

Chrome CI 在模擬時鐘步進與舊的 dump-dom 程序上曾逾時。驗證改成有界步進動畫及等待實際 DOM 可用；保留相同的錯誤、轉義、角色互動與抵達斷言。

交付收據：[PR #1318](https://github.com/fallrising/newclear/pull/1318) 於 2026-12-01T18:57:30Z 合併。合併提交 `75337b783da71f9a43920844c44e58e595bf9f70` 已由遠端回讀。候選通過必要 CI（含 Chrome 與 workerd）。桌面及手機畫面由主控依 owner 指定檢視，已確認七席標籤及實際程序狀態。

## T-0008 — 真實宿主、3D 辦公室及正式環境驗收

依 owner 指示完成現有主線。以本次 newclear main `1919839989c28f2c1790f82c51222d916312fd80` 為基準，沿用 SDD、SUCCESS 及 RUNBOOK。先以真實宿主產生白名單事件，經本機 workerd 在頁面觀察；Three.js 與文字清單共用狀態、斷線及警示。owner 已指定本輪完成本機與 PR，正式部署另行批准。
分工偏好來源版本 `5be3bff146e455506bef9ca2ae10ab840aaa1504`，路徑 `agents/cli-workers/skills/cli-team/references/owner-routing-prompt.md`。主控整合、執行驗證並交付。開發葉節點使用 GPT-6.2-Sol，各自獨立工作區，深度 1、無再分派。Neon 審閱畫面，Claude Code 審查邏輯，各以限時單次審閱為一輪，需修正才複審。供應商額度依實際帳戶。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0008-1 | 復核重啟、版本與去重證據 | AC-03 | done | 2026-12-01T13:42:48Z | 2026-12-01T18:23:09Z | 2026-12-01T18:23:09Z |
| T-0008-2 | 驗證整合分支、CI 與合併收據 | AC-05 | done | 2026-12-01T13:42:48Z | 2026-12-01T18:23:09Z | 2026-12-01T18:23:09Z |
| T-0008-3 | 3D 場景、文字清單、移動及實機回歸 | AC-06 | done | 2026-12-01T13:42:48Z | 2026-12-01T18:23:09Z | 2026-12-01T18:23:09Z |
| T-0008-4 | 單一真宿主自動回報，核對畫面與狀態版本 | AC-07 | done | 2026-12-01T13:42:48Z | 2026-12-01T18:23:09Z | 2026-12-01T18:23:09Z |
| T-0008-5 | 準備正式資產，等 owner 核准部署與演練條件 | AC-08 | todo | | | 2026-12-01T13:42:48Z |

驗證採用 Node check/test、真 workerd、Chrome 桌面與行動視窗、獨立模型審查、全倉索引及 GitHub CI。


[本機交付 PR #1307](https://github.com/fallrising/newclear/pull/1307) 於 2026-12-01T18:23:09Z 合併，主控已回讀合併提交 `aa3a369b463c5112191b960359a3f1dcf9081686`。候選三項 CI 通過，Claude Opus 5.5 接受程式修正。Neon 提供設計建議，讀圖被拒；owner 親自確認了畫面。私人網路的唯讀頁面也已顯示真 Claude Code 工作從開始到完成的三次回報。正式環境 AC-08 留待另行批准。

## T-0007 — 瀏覽器文字狀態頁

範圍：唯讀 HTML 文字 fallback、15 秒 jitter 單一請求輪詢／隱藏暫停／失敗退避、斷線與最後成功時間、安全文字節點、限定靜態根的本機 preview。預定 Node/Chrome/review/CI。不部署、不冒充 Three.js 或完整 AC-06。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0007-1 | 51 Node tests、真 Chrome、索引通過；[證據](../DASHBOARD.md) | AC-06 | done | 2026-10-31T19:08:22Z | 2026-10-31T19:13:20Z | 2026-10-31T19:13:20Z |

收據：[PR #881](https://github.com/fallrising/newclear/pull/881)，merge `f6af5b9913e85ec3a77c16073cd89befbb07a20d` 已 fetch 回讀。候選 `c979ad9` 的 contracts（含真 Chrome、workerd）、project contracts、workflow static validation 全通過後正常合併。Opus review 建議已修正並用回歸驗證，沒有宣稱第二輪模型審查。此收尾只改 BOARD；完整 AC-06、Three.js 與長期真宿主接入仍 pending。


## T-0006 — 前端共用呈現規則

Owner 指示繼續。範圍：純函式呈現模型，八狀態、stale/alert 優先序、雙向協作與固定座位、預設關閉夜間 overlay。測試輸入不變、順序穩定與邊界時間；Claude 唯讀 review。不是 renderer、路徑規劃或完整 M2；Three.js／瀏覽器／真實宿主與部署驗收仍保留。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0006-1 | 呈現模型、48 tests、Opus review 與索引通過；[證據](../PRESENTATION.md) | AC-06 | done | 2026-10-31T19:02:39Z | 2026-10-31T19:06:15Z | 2026-10-31T19:06:15Z |

收據：[PR #877](https://github.com/fallrising/newclear/pull/877)，merge SHA `220252da3ad2f9c9e56764f1e2d3ceb2c104659a` 已 fetch 回讀。候選 `b4b7e7c` 的 contracts（含真 workerd）／validate 均通過後正常合併。程式／測試模型 review PASS，非阻擋建議的後續防禦修改以測試驗證；未冒稱修改後另有一輪模型 review。此收尾僅改 BOARD；完整 AC-06、renderer 與瀏覽器驗收仍 pending。


## T-0005 — 長命令 heartbeat

Owner 指示繼續開發並可用 Claude review。範圍：每 5 分鐘 terminal heartbeat、單一 in-flight、結尾等待 heartbeat 後才上報、失敗可見且不重試命令。預定 Node 回歸、真 workerd、索引與唯讀模型 review。沒有 provider 原生 hook 或 UI 驗收聲明。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0005-1 | 43 tests、workerd、Opus 5.5 review 通過；PR #873 已合併 | AC-07 | done | 2026-10-31T18:54:29Z | 2026-10-31T18:58:16Z | 2026-10-31T18:58:16Z |

合併收據：[PR #873](https://github.com/fallrising/newclear/pull/873)，merge `a8c621e43d7226c7c5b3c76e827ab2d8640ae12e` 已 fetch 回讀。候選 `035eeff` 的 contracts／validate 均通過；程式與測試經 Opus 5.5 二輪唯讀 review 後無 blockers，文件主導自檢。AC-07 整體仍 pending，沒有 deploy/release。此最終收尾僅改 BOARD。


## T-0004 — 命令取消生命週期

Owner 最新指示：每個里程碑 commit → PR → 必要檢查通過且無阻擋後合併，取代先前 Draft-only。不延伸至部署、release 或付費。
範圍：SIGINT/SIGTERM 轉送子程序、有限時間終止、取消不回報 done；以實際 subprocess 回歸。AC-07 整體仍 pending。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0004-1 | 取消與真程序回歸已合併；[39 tests/workerd/索引證據](../evidence/m1-cancellation.md) | AC-07 | done | 2026-10-31T18:39:26Z | 2026-10-31T18:42:16Z | 2026-10-31T18:42:16Z |

T-0004 收據：[PR #866](https://github.com/fallrising/newclear/pull/866) 正常合併，merge SHA `2997e63aff00b51836669d343ee95154c4706b64` 已 fetch 回讀。候選 `21b392f3e67a325d31b85e4c5b82a359e988dfe8` 的 contracts／validate CI 通過，無衝突；沒有獨立 review 紀錄。此完成狀態不代表完整 AC-07、產品、部署或 release 完成。此收尾 PR 僅更新 BOARD。

PR #863 已於 2026-10-31T18:39:26Z 合併；merge SHA `2665c0886ba7e99ac1cbfdafc8daf7bf2ec53d8d` 已 fetch 回讀。必要 contracts/validate CI 通過，無獨立人工 review 紀錄。T-0002/3 完成僅指有界交付，非完整 M1。


## T-0002 — M1 持久化驗證補強（進行中）

來源：owner 直接指示開發 virtual-office-lab。保持 Draft-only、不部署、不付費、不宣稱完整 M1 或產品完成。
本次範圍：實際 local workerd 重啟後保留去重與每分鐘配額；相同事件變更拒絕、拒絕與重試不改公開狀態。
預定驗證：Node check/tests、真 local workerd smoke、全倉索引與 success contracts。真 Agent hook 與前端仍是後續缺口。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0002-1 | SQLite 重啟去重／限流回歸本機通過，Draft-only；[證據](../evidence/m1-persistence.md) | AC-03 | done | 2026-10-31T18:29:44Z | 2026-10-31T18:39:26Z | 2026-10-31T18:31:13Z |


## T-0003 — 命令生命週期上報 adapter

來源：owner 指示「好，繼續」。範圍為明確授權命令的開始／完成／失敗上報，不讀命令輸出，不新增模型呼叫或部署。延續同一 Draft PR；不是各宿主原生 hooks 或完整 AC-07 驗收。
預定驗證：實際子程序成功／失敗、憑證隔離、上報故障不冒充成功、既有 Node 與全倉檢查。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0003-1 | office-run、35 測試與真 workerd 命令上報通過；[證據](../evidence/m1-lifecycle.md)，Draft PR #863 | AC-07 | done | 2026-10-31T18:36:35Z | 2026-10-31T18:39:26Z | 2026-10-31T18:38:12Z |

## T-0001 — 虛擬辦公室設計、CLI 與 Workers 骨架

來源：owner 2026-10-31 直接指示。認領者：本次 ChatGPT agent。
基準：`8bf48551f524086d81fa66d946c984f8052152ff`；認領 commit：`31c891ae0190e8673a9b3212f1f200530a82f824`。
交付：SDD、office-report、Workers 骨架、Grok Bot 提示詞、測試、索引與 PR。
最初停在 Draft PR；owner 於 2026-10-31 後續明確指示「合併PR」，本次合併與必要收尾沿用該授權，不延伸至 release、公開部署、付費呼叫、全功能 Three.js 前端或真實 provider 驗收。
專案完整主線保留 3D 辦公室與真實 Agent 接入，不以骨架冒充完成。
驗證與限制：[M0 證據](../evidence/m0.md)、[SUCCESS](../../SUCCESS.md)、[PR #837 最終驗證收據](https://github.com/fallrising/newclear/pull/837)。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-1 | SDD、狀態與公開邊界；文件自檢通過並已合併 | AC-01 | done | 2026-10-30T16:55:00Z | 2026-10-31T03:13:31Z | 2026-10-31T03:14:24Z |
| T-0001-2 | 安全上報 CLI；28 項測試通過並已合併 | AC-02 | done | 2026-10-30T16:55:00Z | 2026-10-31T03:13:31Z | 2026-10-31T03:14:24Z |
| T-0001-3 | Workers/DO 骨架；真 workerd 併發 CAS／程序重啟 smoke 通過，完整 AC-03 缺口保留 | AC-03 | done | 2026-10-30T16:55:00Z | 2026-10-31T03:13:31Z | 2026-10-31T03:14:24Z |
| T-0001-4 | 完整 Grok Bot 提示詞、配置與部署驗收手冊已合併 | AC-04 | done | 2026-10-30T16:55:00Z | 2026-10-31T03:13:31Z | 2026-10-31T03:14:24Z |
| T-0001-5 | 索引與必要 CI 通過；PR #837 已依 owner 指示合併並回讀 | AC-05 | done | 2026-10-30T16:55:00Z | 2026-10-31T03:13:31Z | 2026-10-31T03:14:24Z |

### 2026-10-31 合併與回讀收據

- 原 PR：[837](https://github.com/fallrising/newclear/pull/837)，`merged: true`；實際合併時間 `2026-10-31T03:13:31Z`。
- 核對候選：`b1400eef07117bdffafc7e2ffe1150da440a42d0`；合併前 main：`c896f0618256255216400e45cef9f87f9aef4b7d`。
- 合併 commit：[`3ec429ebd10b9d167f2b0b2a21b618efb4245022`](https://github.com/fallrising/newclear/commit/3ec429ebd10b9d167f2b0b2a21b618efb4245022)。GitHub app 回讀 main、PR 與 commit；整個 tree 為 `341373552734ba27d82da7d4c89ce99dd347d5c2`，與已測候選一致；本任務板原 blob `1a9c9f1717dca261c6732dca96a5a1898f895228` 亦已回讀。
- [Virtual Office Lab CI](https://github.com/fallrising/newclear/actions/runs/41098262046)：completed/success；28 項 Node 測試、語法、全倉索引與真 local workerd／SQLite DO smoke 通過。
- [Project success contracts](https://github.com/fallrising/newclear/actions/runs/41098262133) 及 [Workflow static validation](https://github.com/fallrising/newclear/actions/runs/41098261836)：completed/success。
- 合併前無衝突，使用 expected HEAD 保護的正常 merge；沒有 force push、改寫歷史或更動 CI／保護規則。PR 審查紀錄為空，不宣稱獨立審查通過或完整產品已獲驗收。

本收尾依根 AGENTS 的最終任務板規則，只修改此 BOARD，不修改 runtime、SUCCESS 驗收條件或索引。後續收尾 PR 仍須通過必要 CI，並回讀提交及合併結果；不以原 PR 的通過結果冒充收尾 PR 已通過。

### 保留缺口與交接

`done` 僅指 T-0001 的 M0 設計／CLI／骨架交付已合併。AC-03 的真 workerd 證據涵蓋上報、同版本併發寫入衝突及程序重啟後的 revision／status／lastSeen；跨重啟限流與去重的完整產品驗收仍 pending，不能由 Node 契約測試代替。

AC-06（3D 前端）、AC-07（真實 Agent）、AC-08（公開部署與恢復）仍未完成；`mainline: incomplete`、`usable_tag: none` 不變。沒有 release、deploy、模型 API 呼叫或建立 usable tag。

下一階段沿既定主線先驗證真實 Agent 上報，再接入 Three.js 狀態展示；本次未啟動該階段。需要執行時重新確認該階段的宿主、授權與驗收範圍。
