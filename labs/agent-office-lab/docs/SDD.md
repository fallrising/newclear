# Agent Office Lab — MVP SDD

> 公開匯入版：先依 [SETUP](SETUP.md) 設定環境（research 文件請見 ../docs/SETUP.md）。原 runs 的連結改指向歷史摘要，原始日誌及截圖不公開。

版本：0.1，2026-10-31。SDD 在此指規格驅動開發的設計文件（Software Design Description）。狀態：P0 基底已安裝、建置及通過 614 個測試與瀏覽器 smoke；四 provider 的 live integration 與 MVP 驗收尚未完成。見 [本機進度](OFFICE-LOCAL.md)。

最新：OpenCode、Grok、Pi + DeepSeek、Cursor 各有真實合成任務通過 AC-02／03／04／13；OpenCode 的權限、取消及恢復已有子集證據。T-0011 新增[唯讀結果入口](RESULTS.md)，核對既有產物並呈現四種模型來源。統一偵測／派工、其他 provider 的生命週期與完整 MVP 尚未完成；原 AC 條件不變。

2026-11-01 owner 擴充：新增 Cursor Agent 第四工位，沿用單執行佇列、原生 PTY／hooks、明確模型來源與禁止自動 fallback；新增 AC-13，不縮減既有 AC。

## 1. 目標與使用情境

在這台 Mac 的本地工作目錄，提供單人使用的 agent office：選擇專案、選擇工位，交給 OpenCode、Grok CLI、Pi 或 Cursor Agent 執行任務，看到真實狀態、終端輸出及交付檔案。Pi 必須接 DeepSeek API。Strata 作為可選本地模型，用於先驗證 GitHub 調研工具迴圈及後續 OpenCode 接入。

第一個端到端案例：使用者選擇 research 任務 → agent 搜尋 LLM agent office repositories → 抓取 README／整合文件 → 產生附來源的比較與 SDD 草稿 → 使用者從工位開啟產物。模型提出工具呼叫，host 執行搜尋；模型本身不等同於瀏覽器。

## 2. MVP 邊界

必要能力：

1. 本機單使用者、一個專案空間、四個固定 provider 工位。
2. 註冊／選擇明確的工作目錄；顯示 agent CLI 可用性、版本、模型及登入缺失。
3. 送出單一任務、串流查看輸出、看到等待輸入、完成、失敗與取消；可進入原生終端回覆問題。
4. 每個工位獨立 session；顯式恢復指定 session，避免把上一個 unrelated session 當成本次任務。
5. 任務及產物清單，保留日誌、來源 URL、版本與執行結果。
6. Pi + DeepSeek API 真實呼叫成功；OpenCode、Grok、Cursor 各至少一個真實任務成功。
7. 預設同時一個執行中任務；多張工位卡片不代表必須平行載入模型。

延後：多人協作、雲端部署、語音、遊戲化場景、排程、自動 hiring、多 agent 自主派工、跨專案 PR、成本精算。MVP 不強制製作新 3D 美術；使用上游 lite／現有 office 呈現。

## 3. 架構決策

**ADR-001：優先沿用 AgentSystemLabs/agent-office。** 四種 provider 已存在；先驗證固定 commit，再做 lab 專用設定與小幅修改，不從零重造 terminal／session 層。[調研與來源](../research/repositories.md)

基底 commit：`852e2ab28c4f3f31bffdf4b20353bd119c9d3270`。後續 checkout 放 `vendor/agent-office/`，記錄 Node／套件鎖／CLI 版本。上游文件及程式碼只證明實作存在，不能取代本機驗收。

**ADR-002：保留各 agent 原生協定。** MVP 使用上游 PTY + plugins/hooks/extensions。Pi RPC、Grok ACP 是後續機器操作選項，不與目前 PTY 設計同時開發。

**ADR-003：本地優先、隱私優先。** 依使用者後續要求，私人任務優先使用 Strata model backend；它不取代 Office 控制層。Strata 不可用時直接失敗，不能靜默改用雲端模型。Grok、Pi + DeepSeek 保留為明確選擇的遠端能力，使用公開／合成資料驗收；Pi 亦可另外配置 Strata。Codex CLI + Strata 的實際可用性另見 [本地工作實驗](LOCAL-CODEX.md)。

```mermaid
flowchart TD
    UI[Local Office / lite] --> Host[Office host: tasks, sessions, artifacts]
    Host --> OC[OpenCode PTY + event plugin]
    Host --> GK[Grok CLI PTY + hooks]
    Host --> PI[Pi PTY + extension]
    Host --> CU[Cursor PTY + workspace hooks]
    CU --> Cursor[Explicit Cursor login and selected model]
    OC --> Model[Selected model provider]
    Model -. optional .-> Strata[Strata localhost:8080/v1]
    GK --> XAI[Grok login / supported credentials]
    PI --> DS[DeepSeek API]
    Host --> Store[Local tasks, sessions, run evidence]
    Harness[Strata research harness] --> Strata
    Harness --> GH[GitHub read-only search / repo metadata]
```

T-0012 加入[統一 CLI](DISPATCH.md)：真實斷網 detect、預設 plan、顯式 run 與四 runner 共用執行鎖。此為既有合成任務入口；T-0013 已完成本地 OpenCode 新入口真實任務、原生取消與 Ctrl+C 清理，遠端新入口及 UI 派工仍待驗。原生事件與生命週期契約不變。

## 4. Provider 接入契約

| Provider | MVP 路徑 | 驗證重點 | 狀態 |
|---|---|---|---|
| OpenCode | 原生 CLI + 上游 Office plugin；lab wrapper 保留本地 status plugin、固定 Strata | prompt、session、permission、question、error | 1.19.5 + Strata 真實檔案任務及取消通過；完整生命週期未驗收 |
| Grok CLI | 暫採官方版，原生 CLI + 上游 Office hooks、獨立 `GROK_HOME` | session 恢復、登入與等待提示、完成／錯誤；不得與社群 `grok-dev` 混用 | 官方 Grok 1.0.70；grok-4.6 真實任務 AC-03 通過，完整生命週期待驗 |
| Pi + DeepSeek | 原生 Pi + 上游 Office extension、每工位 session directory | DeepSeek model/provider 實際可用；`agent_settled` 才可結束任務 | Pi 1.4.0 + DeepSeek 有界真實任務通過（AC-04） |
| Cursor Agent | 官方 CLI + 上游 Office 的 workspace .cursor/hooks.json；隔離 HOME 與 CURSOR_CONFIG_DIR | session、模型、完成／錯誤、登入等待；不自動轉接 Grok host | 固定官方 2026.10.22-27dcf5f；Composer 2.5 真實任務 AC-13 通過，完整生命週期待驗 |

每個 provider 提供共通行為：`detect`、`launch`、`sendInput`、`cancel`、`resume`、`stop`，但不要求參數與事件名稱完全相同。`detect` 必須核對 executable 實際來源與 `--version`／`--help`，不能只看檔名 `grok`。

Pi 設定：使用 `DEEPSEEK_API_KEY`，候選預設 `deepseek-flash`；若實際 catalog 不支援則從 `models.json` 明確配置。環境插值語法依目前 Pi 文件使用 `$DEEPSEEK_API_KEY`。推理模式、tool-call 後 reasoning content 的傳回，需以所裝 Pi 版本的相容設定驗證。API 金鑰只交給對應子程序，不傳前端、不寫入 evidence。

Grok CLI 版別尚未決定前，不安裝任一同名套件；本設計的官方版是假設，若改為社群版只替換其 adapter，不變更其他兩種整合。

## 5. 任務、session 與事件

Lab 的邏輯資料契約（可映射既有上游資料，不要求新建重複 DB）：

```text
Project { id, rootPath }
Worker  { id, provider, executable, version, model, sessionId?, status }
Task    { id, workerId, projectId, prompt, state, createdAt, endedAt?, runId }
Run     { id, taskId, attempt, cwd, providerVersion, model, configHash, exitCode? }
Event   { runId, seq, timestamp, type, nativeSessionId?, payload }
Artifact{ runId, relativePath, kind, sha256 }
```

`seq` 由 host 為每個 run 單調遞增；輸出按事件保存、UI 斷線後可重播，不因瀏覽器重連重送 prompt。未知 token／cost 為 `null`，不能填 0。重試建立新 run，保留前次失敗。

```text
queued -> starting -> running -> completed
                     running -> waiting_input -> running
                     running / waiting_input -> cancelling -> cancelled
starting / running / waiting_input -> failed
host restart with unfinished run -> interrupted (manual resume only)
```

原生 CLI 可以在 turn 完成後繼續存活；task 的 completed 不等於程序退出。錯誤退出不能標 completed。Pi `prompt` accepted 或 `agent_end` 不等於任務 settled；若 extension 提示 handled 而未啟動 run，按對應結果結束，避免永遠等待不存在的事件。

Worker 的 idle／offline 與 Task 狀態分開。沒有事件時呈現 starting／unknown，不能從固定秒數或終端關鍵字猜成功。

## 6. 工作目錄、輸入與取消

每個 task 使用指定 workspace；MVP 串行，避免四個 agent 同時改同一檔。若後續啟用並行，必須改用獨立 git worktree 或複本，不能只加大 concurrency。

終端輸入只能送給所選 worker 的當前 session。使用 argv array 啟動程序，不把 prompt 拼入 shell 字串。取消先發原生中斷，再於 10 秒後終止本 run 擁有的程序與其子程序；不按程序名稱批量 kill。取消保留現有產物及日誌，不宣稱回滾檔案修改。

只監聽 loopback；hooks 使用上游每 worker token。產物路徑須解析 realpath 並限定 project/run root，阻擋 `..` 與 symlink 逃逸。工作目錄邊界不是 OS 沙箱；檔案、shell 權限仍由各 agent 原生機制執行。等待權限時在終端顯示，不加全域自動批准旗標。上游 Grok／Cursor `--trust` 必須在第一次 workspace 設定時揭露或移除，而非把工作目錄信任與每次工具授權混為一談。

## 7. Strata 調研實驗

沿用既有 Qwen3.8-Flash-Next Q2_0／Metal checkout 和權重。輕量自訂研究迴圈先 4096 context、串行請求、temperature 0、關閉 thinking，限制結果大小與 max_tokens；context 不足時另開 8192 實驗。真正的 Codex CLI 則使用獨立 32768 context 設定，因其初始 instructions/tools 已可能超過 4K。都不改寫既有 benchmark 設定。

最小工具為 `github_search_repositories(query)` 與 `github_get_repository(full_name)`；host 只允許唯讀 GitHub API，限制回傳欄位與筆數。不執行 repo README 中的命令，也不把搜尋片段當成系統指令。工具失敗回傳明確 error，不能生成假的成功結果。

完整成功門檻：模型真的發出 tool_call → host 執行搜尋 → 回傳對應 tool_call_id → 模型產生帶實際 URL 的比較；至少三個可驗證候選。保存 request／response／tool result／時間與模型 id。模型草稿存獨立檔案，經來源核對後才併入正式 SDD。

GitHub 調研實驗先前在 bind 階段被沙箱拒絕，AC-10 尚未通過。[實測紀錄](STRATA-EXPERIMENT.md)。後續 2026-10-31 已另外完成 Codex CLI → Strata 32K 的基本合成檔案工具迴圈，詳見 [本地工作驗證](LOCAL-CODEX.md)；這不替代 AC-10 或 Office MVP 驗收。

## 8. 驗收清單

| ID | 操作與預期 | 必要證據 |
|---|---|---|
| AC-01 | 四種 CLI detect 正確；缺失或不相容時不啟動 | 版本、help capability、缺失原因 |
| AC-02 | OpenCode 在 fixture workspace 寫一個指定內容的檔案 | 原生事件、session id、檔案 hash |
| AC-03 | 官方／確認版 Grok 完成同等任務 | 同上；記錄實際 CLI 身分 |
| AC-04 | Pi 透過 DeepSeek 完成同等任務 | provider/model、settled 事件、檔案 hash |
| AC-05 | 權限／使用者問題出現 waiting_input；回覆後繼續 | 原生問題及狀態序列 |
| AC-06 | 取消執行中任務，10 秒 grace 後清掉所擁有程序 | PID ownership、退出／取消事件 |
| AC-07 | 模擬 CLI crash／API 401／429，不顯示成功且無無限重試 | 失敗原因及最多 2 次顯式重試記錄 |
| AC-08 | browser refresh 不重跑；host 重啟後 unfinished 標 interrupted | run/session 不重複、恢復記錄 |
| AC-09 | OpenCode／Grok／Pi／Cursor 執行結果可分別開啟，模型與來源可辨識 | 四個真實 run 的 evidence |
| AC-10 | Strata 完成真實 GitHub tool loop | 模型 tool_call、API 結果、後續回答；獨立於 AC-02–AC-09 |
| AC-11 | 路徑逃逸、偽造 hook、含金鑰輸出測例被阻擋／遮蔽 | 針對性測試結果 |
| AC-13 | Cursor Agent 完成同等合成任務 | CLI 身分、session、model、原生完成事件、產物 hash |

MVP 完成要求 AC-01–AC-09、AC-11、AC-13 通過；Strata 實驗另以 AC-10 判定，不以 mock 代替 live。UI 收到狀態後 1 秒內更新、停止後無 orphan process，作為待量測目標，不是目前成績。

T-0014 的 [Pi 401／429 故障驗收](FAILURES.md) 使用真實原生工位與本機注入 HTTP 錯誤，已驗證失敗、不自動重試、清理與結果分類。這是 AC-07 子集，不代表 DeepSeek 真實服務故障、其他 provider 或完整顯式重試流程通過。

T-0015 的 [Pi CLI crash 驗收](CRASH.md) 已確認 working → exited、不自動重跑、清理與明確新 session 啟動；不以 PTY exit code 0 當任務成功。這是 AC-07／08／09／11 子集，原 session 恢復、其他 provider 與完整顯式重試仍待驗。

T-0016 加入 [Pi 有界明確重試](RETRY.md)：同任務初次加最多兩次重試，固定模式／fixture、不同 run／session，保留失敗，拒絕過期分支及未清理紀錄。遠端仍須每次明示授權；跨 provider 與 UI 執行流程另行驗收。

T-0017 的 [本機操作台](CONSOLE.md) 連接四工位偵測／計畫、本地明確派工、原生終端與白名單結果。一次性計畫、同來源寫入與所屬 runner 停止沿用既有全局執行鎖；頁面不啟動遠端付費任務。這是 AC-01／06／08／09／11 子集；一般任務輸入、四 provider 整體生命週期及安全驗收仍 pending。

T-0018 加入 [Pi 原生取消檢查](CANCEL.md)，以真實 CLI、本機 held request、Office worker.kill／worker.remove 及程序樹清理驗證 AC-06／08／09／11 子集。結果為 cancelled，不推論、不發付費請求；其他 provider 及真實遠端取消仍待驗。

T-0019 補 [操作台跨入口／重啟狀態](CONSOLE.md)：共用鎖與中斷紀錄的唯讀檢查、明確阻擋、啟動前重查；不接管未知工作、不自動解鎖或重跑。真實 helper 程序驗證這個控制層子集，不能替代原生 provider 恢復。

## 9. 實作順序與退出條件

1. **P0：基底驗證。** 固定上游 checkout、保留授權，啟動 lite/office；記錄 package lock 與 CLI 版本。核對四種 provider，特別是 Grok 版別與 Pi + DeepSeek。若現有 adapter 失效，先小範圍修 adapter；只有 host 無法支援生命週期才另寫輕量 host。
2. **P1：最小流程。** 只暴露四工位、單 workspace、單 run queue、原生終端、產物清單；完成 AC-01–AC-06、AC-13。
3. **P2：可靠性。** 完成 AC-07–AC-09、AC-11，補重連、取消與失敗 evidence。完成這一步才稱 MVP。
4. **P3：本地模型實驗。** 在可使用 loopback／Metal 的環境跑 AC-10，驗證後再把 Strata 配給 OpenCode。沿用既有資源 guard，與 Decider 不同時載入。

## 10. 待確認及限制

- Grok 官方版或社群版：已詢問；暫採官方版以便沿用基底。
- 尚未取得四種 CLI 的本機實際版本與 provider 登入成功證據。
- 預設執行沙箱無法取得 Metal；本次已對具體 runner 命令取得批准，成功使用 Metal／loopback／sysctl。模型工具本身仍使用 workspace-write 沙箱。
- 已有 SDD、調研、可重跑的 Strata 檔案／程式修復驗證，以及固定 Office 基底與本機預覽 launcher；不宣稱雲端 API 或三個 CLI 已整合完成。

T-0020 的 [Pi 同 session 重新連接](PI-RESUME.md) 已驗證：本機 429 歷史持久化、所屬 CLI 退出、明確一次性無 prompt resume、新 PID／同 session／hook token 更新與歷史保留。結果維持 stopped，不自動請求或重試；Office host 持續存在，不將此結果視為完整 host crash 恢復或任務續做成功。

T-0021 新增[本地文字任務](LOCAL-TEXT-TASK.md)：明確登記來源目錄、選擇專案與自訂要求、不可變快照、單次本地執行、純文字產物查看與下載。來源目錄不被修改，完成狀態只驗證原生事件／工具／檔案與清理，內容仍需使用者確認；一般程式修改及遠端入口仍 pending。

T-0022 新增[單檔修改提案](LOCAL-FILE-PROPOSAL.md)：指定快照內既有檔案、先讀目標後產生完整替代內容，結果重算原文／提案差異並以原檔名下載。原檔不寫回，不執行生成程式；此為可審閱的本地修改流程子集，多檔修改、自動測試與安全套用仍 pending。

T-0023：Pi Office host 重啟與明確同 session 重新連接。以本機 429 建立真實 Pi 的未完成歷史，核對所屬 Office 主程序後注入 SIGKILL；新 host 將工位停泊為 interrupted，重複重啟及瀏覽器刷新均不自動派工。明確一次性無 prompt resume 接回相同 session，保留歷史且不追加模型請求。

驗證計畫：離線恢復政策／一次性 gate／模式互斥／結果分類，真實 Pi 與三代 Office 主程序、歷史 hash、Chrome 中斷提示／刷新、零外部請求及完整程序清理。完成 AC-08／09／11 子集；不宣稱中斷任務續做、遠端服務或其他 provider 通過。

T-0024：依 owner 指示，由 Claude Opus 5.5 提供技術指導，Pi agent 在獨立工作區平行實作下一步遠端操作台派工。優先範圍為固定 Pi／DeepSeek 任務的一次性操作員授權、頁面明確確認、派工／停止／結果整合；預設仍不允許遠端執行。

驗證計畫：Claude 指導先固定 API 與檔案分工，Pi 後端與介面工作分離；主導 agent 審查整合、離線授權／競態／失敗回歸及瀏覽器驗收。開發委託的模型呼叫與產品遠端實測分開記錄；沒有產品付費任務批准前，只跑本機故障／測試替身，不能宣稱遠端模型端到端驗收。原限制、共用執行鎖及完整清理要求保留。

T-0024 的[一次性遠端操作台授權](REMOTE-GRANT.md)已通過離線、測試替身瀏覽器與真實 Pi 本機 429／取消回歸；[證據](evidence/remote-grant-2026-11-07.json)。這是控制層子集，尚無新入口到 DeepSeek 產物的真實付費驗收，完整 AC 不變。

T-0025：Pi 原生問答／確認互動。維持 Claude Opus 5.5 技術指導、Pi agent 實作、主導 agent 審查與交付。以真實 Pi 的測試專用 slash command 與原生確認視窗驗證 needs_input、拒絕及接受後繼續；只執行固定合成動作，沒有模型 prompt、遠端費用或產品 grant。

驗證計畫：固定獨立 check 模式、與遠端／retry／其他模式互斥；原生 authenticated question hooks、同 session、拒絕無產物、接受後固定 marker、零模型請求、完整程序清理與操作台結果分類。此為 AC-05／09／11 子集，不把測試指令當成真實模型工具權限，也不標完整跨 provider AC 通過。


## T-0026：Pi hook 邊界

T-0026：Pi 原生 hook 身分與 session 邊界驗收。沿用 Claude Opus 5.5 技術指導、Pi agent 實作與主導 agent 整合交付。核對固定合成任務的 worker／provider route／token／session，拒絕錯配或舊世代事件；保留合法啟動及明確同 session 重新連接。以固定上游的真實 loopback hook 入口及無模型 Pi session 驗證，不修改 vendor，不建立產品付費 grant。

驗證計畫：先由 Claude 對已核對公開來源提出具體設計，再按互不重疊檔案分工；離線負向案例、真實 HTTP 拒絕與狀態不變、合法事件仍通過、零產品模型請求、身分追蹤及完整清理。此為 AC-11／08 子集，不宣稱整棵程序樹隔離或跨 provider 全部通過。

T-0026 實際完成 Pi hook 身分、固定 session、明確世代與舊 token 拒絕子集；[操作及限制](PI-HOOK-BOUNDARY.md)、[證據](evidence/pi-hook-boundary-2026-11-07.json)。268 項元件測試與四條真實原生路徑通過，完整 AC-08／11 仍 pending。

## T-0027：結果輸出遮蔽

T-0027：結果輸出的合成秘密遮蔽（僅 AC-11 子集）。沿用實際 Claude Opus 5.5 指導 → 兩個實際 Pi CLI（openai/gpt-5.5）獨立工作區分工 → 主導審查、驗證與 PR 交付。以有限合成秘密測例驗證結果 API 的 jobs[].result／results.runs[]、CLI JSON、離線 HTML 內嵌資料及顯示、操作台原文／差異／替代內容與 Blob 下載。由 Claude 確認有限匹配規則、輸出欄位與 hash 契約後凍結分工。

驗收／驗證計畫：Given 含指定合成秘密及安全 Unicode／換行的既有報告、來源快照與產物，When 讀取結果，Then 先驗原始 hash，再生成遮蔽輸出；涵蓋的出口不含指定秘密，安全內容保留、私有來源 bytes 不變，原始產物 hash 與實際下載 UTF-8 bytes hash 明確區分。篡改原產物／來源仍不能 verified/completed，原失敗狀態不能變成功。執行針對性 Python／Node、實際 loopback HTTP 與瀏覽器 Blob 下載驗證、元件 offline／publication 及 repo gates。產品模型請求為零，不重跑未受影響的 T26 原生／昂貴模型驗收；不宣稱一般秘密偵測、完整憑證隔離或完整 MVP，AC-11 保持 pending。

T-0027 接續：完整 Claude Opus 5.5 指導與[輸出契約](RESULT-REDACTION.md)固定後，owner 更新憑證並新授權兩個實際 Pi（openai/gpt-5.5）各一次；後端與 UI 實作已由主導整合。先驗原始 bytes／hash，再投影結果字串、重算顯示差異與下載 hash；ref 支援遮蔽後同名查詢／重試，不能繞過既有 eligibility。實際 HTTP、CLI、離線 HTML 與 Chrome 下載驗證通過；[證據](evidence/result-redaction-2026-11-16.json)。先前 401／部分回覆保留，沒有自動重試；完整 AC-11 仍 pending。

## T-0028：綁定來源的遠端重試授權

T-0028：Pi 遠端重試的一次性授權。CLI 明確建立綁定指定失敗 parent／root／下一次 attempt／fixture 與歷史摘要的 grant，操作台透過既有 ref 選取與明確確認執行；首次 grant 與 retry grant 不可互用。保留固定模型／限額、最多兩次重試、單一 pending grant、來源綁定、共用執行鎖與消耗後不退還。主導直接實作，零新增開發模型委託／產品模型請求，不建立實際 lab 的付費授權。

驗證計畫：原始失敗、receipt、ledger、fixture 與來源綁定；錯 parent、過期／撤銷、兩次上限、競態與重啟、預檢失敗不消耗、消耗後啟動失敗不退還。實際 loopback HTTP 與 Chrome 使用隔離臨時 lab／測試程序驗證計畫、明確點擊、重複提交與刷新；不以替身宣稱 DeepSeek 推論或完整 AC 通過。元件 Python／Node／publication 與 repo indexes gates，PR／CI／正常合併後結案。

## T-0029：Pi 操作台真實遠端流程

新單次批准的指定parent重試已通過：Chrome確認→dispatcher／一次性grant→Pi／DeepSeek原生工具任務→已核對結果→Blob下載。原HTTP402失敗保留，沒有自動重跑；刷新與操作台重啟不派工。此為AC-01／04／08／09／11的Pi子集，其他provider及完整安全／MVP條件不變；[證據](evidence/pi-console-completed-2026-11-22.json)。

## T-0030：Cursor 操作台授權

T-0030：將既有一次性授權延伸到固定 Cursor／Composer 2.5 首次合成任務。保持預設120秒、四工具、4096bytes，request／token／金額硬上限未知；不接受 Cursor retry、不改固定 CLI 或全域設定。單一 pending grant（跨 provider）、來源／版本／限制綁定、預檢及執行鎖內消耗、失敗不退款、頁面明確確認與重啟不重跑。驗證用隔離臨時 lab、真實 HTTP／dispatcher／exec lock、Chrome，環境偵測與 provider 為明示替身；不以其宣稱 Cursor 模型或原生取消通過。保留 Pi fresh／retry 回歸及全部歷史證據。

## T-0031：授權控制流程審查

T-0031：owner 重新訂閱 OpenCode 並要求繼續；新單次 Pi／GLM 5.3 唯讀審查已合併的 Cursor grant 控制流程，主導重現可驗證問題、修正必要邊界並交付。固定一請求、零工具、6000 output tokens、180秒、回報成本US$3後停止（非金額硬上限）；不自動重試／fallback。與產品模型驗收分開，沒有 Cursor 產品付費授權。驗證 AC-01／09／11 子集的來源綁定、一次性執行與保守結果；必要 Python／Node／HTTP／瀏覽器回歸及 repo gates。完整MVP／Cursor真實新入口狀態不變。

T-0031 本機結果：主導重現已消耗 Cursor grant id 可被新程序再次帶入的授權指紋歸屬問題，加入 dispatcher 同 PID／繼承鎖／私有消耗收據與排他 runner 領取檢查；失敗不退還。單次 Pi／GLM 5.3 開發審查 HTTP401 Invalid credential，未取得審查，沒有重試／fallback；不是產品模型驗收。詳[證據](evidence/cursor-grant-handoff-2026-11-23.json)。完整 MVP／Cursor 真實新入口仍 pending。

## T-0032：Pi 授權參照交接

T-0032：Pi runner 的 server grant 參照必須經 dispatcher 同 PID／繼承鎖的一次性交接；驗證 provider、來源、消耗收據與 fresh／retry parent 對應，並於預檢／憑證讀取／retry ledger 寫入前領取一次。修正任意32位參照可被當成授權指紋的歸屬問題；直接 --allow-remote 仍代表另次明確操作員批准，不宣稱此為瀏覽器自動重跑或惡意owner防護。沿用產品固定4請求／512output／180秒與最多兩次顯式重試，零產品模型請求。AC-01／07／09／11子集；真實runner入口、dispatcher／exec／收據及HTTP／Chrome使用原生邊界替身驗證。完整MVP仍pending。

T-0032：已修正 Pi runner 接受任意格式正確授權參照的歸屬問題；首次與retry一律驗證dispatcher同PID／繼承鎖／來源／provider／收據並領取一次，retry還核對parent。245Python／74Node與Pi首次五組／retry四組／Cursor五組Chrome通過，失敗歷史與fixture保留；零產品模型請求。原生預檢及provider是明示替身，完整MVP仍pending。單次GLM開發審查使用owner指定1M上限，HTTP400 invalid_request未指明參數，未取得審查且未重試；主導獨立重現與審查。詳[證據](evidence/pi-grant-handoff-2026-11-23.json)，交付狀態以任務板為準。

T-0033 驗證從操作台明確派發一次 Cursor／Composer 2.5 固定合成任務，核對授權、原生結果、工具事件、下載及重新開啟結果。範圍涵蓋 AC-01／09／13 的入口整合。限制為一次 prompt、120 秒、四次工具及 4096 bytes 產物，模型請求數、token 與金額沒有硬上限。

T-0033 真實驗收通過。操作台一次授權啟動 Cursor／Composer 2.5，完成兩次讀取及一次寫入。原生 stop、同 session、產物及實際 Blob 下載 SHA-256 均核對成功；刷新與操作台重啟保留結果且未重跑。30.17 秒，43424 input／476 output tokens，受追蹤的 98 個程序全部退出。剩餘主線包含跨工位權限、取消、恢復與完整安全驗收。 [驗收證據](evidence/cursor-console-live-2026-11-23.json)。

## T-0034 Cursor 操作台取消

T-0034 驗證操作台停止執行中的 Cursor／Composer 2.5 任務。以原生工位移除、所屬程序十秒內退出、執行鎖釋放及刷新後同一筆已取消紀錄驗收 AC-06 子集。沿用 T33 限制，一次真實派工，零自動重試。

T-0034 已驗證 Cursor／Composer 2.5 真實任務。第一次 Read 開始後按「停止執行」，255 毫秒內從操作台 API 讀到已取消與執行鎖釋放，Chrome 隨後也顯示「已取消」。外部取樣追蹤的 63 個所屬程序均在 257 毫秒內退出。重新整理與重啟操作台可讀回相同紀錄，產物不可下載。只派工一次，供應商端何時停止計算及實際費用未知。 [驗收證據](evidence/cursor-console-cancel-2026-11-29.json)。
