# 本機 LLM Agent 接入

選用 `OFFICE_ROSTER=local-agents` 時，唯讀辦公室提供下列獨立席位。「尚無回報」表示該席位從未收到事件。透過[互動 Bash 接入](INTERACTIVE.md)或以下單次前景入口啟動的工作會更新辦公室。畫面顯示最近一次上報時間，超過時效會標示過期。

| 宿主 | 公開 ID | 狀態來源 |
| --- | --- | --- |
| Claude Code | `content` | 原生 Hook，觀測提示提交、工具請求、權限等待、失敗及結束。保留既有歷史。 |
| Codex CLI | `codex` | `codex exec --json` 的單輪事件。可觀測思考、執行命令、檔案變更、搜尋與最終結果。 |
| Cursor Agent | `cursor` | `cursor-agent` 的一次前景 print 程序 |
| Antigravity CLI | `agy` | `agy` 的一次前景 print 程序 |
| OpenCode | `opencode` | `opencode run` 的一次前景程序 |
| Grok CLI | `grok-cli` | `grok --single` 的一次前景程序，獨立於傳統 Grok Bot 的 ID、憑證與歷史 |
| Pi | `pi` | `pi --print` 的一次前景程序 |

五種程序接入使用 `terminal` 表示啟動，`done` 表示程序退出碼為 0，`error` 表示失敗或被取消。供應商可能用退出碼 0 回傳額度或模型錯誤。需在本機檢查宿主回覆，才能確認模型真的完成該次工作。辦公室不收集回覆、工具輸出、提示或命令。

## 設定

使用 Node 22.13 以上。依 [RUNBOOK](RUNBOOK.md) 為每個公開 ID 配置獨立的憑證。在**新環境**執行手冊的產生器時，把名冊檔選為 `local-hosts.json`。既有環境應保留原本的 token 與雜湊，僅加入缺少的席位。Grok CLI 必須在 `AGENT_TOKEN_HASHES` 新增 `grok-cli` 的獨立雜湊。將 token 放在專案外的私人目錄，權限設為 0600。用固定的 `OFFICE_ID` 保留同一間辦公室的歷史。

```sh
npm ci --ignore-scripts
npm run dev -- --var OFFICE_MODE:live --var OFFICE_ROSTER:local-agents --var OFFICE_ID:local-live
```

啟動宿主前，將 `OFFICE_URL` 設為回報端的 loopback origin，將 `OFFICE_TOKEN_FILE` 設為對應 ID 的憑證檔。每個席位同時限一個 session，以免交錯顯示。瀏覽端只需要唯讀頁面網址。示範指令 `npm run demo` 繼續使用獨立的四席模擬資料。

## 啟動工作

- **Claude Code** 使用[原生 Hook 手冊](CLAUDE.md)的 session settings 與 print 入口。
- **Codex CLI** 使用 `node bin/office-codex.mjs -- --ephemeral --sandbox read-only --model MODEL -- '提示文字'`。將 MODEL 換成帳戶支援的模型。在受信任的工作目錄執行；也可讓宿主從 stdin 接收提示。JSONL 仍輸出到本機的 stdout；辦公室只接收固定狀態。每種活動在單輪最多回報一次。收到完整的單輪結束事件且程序正常退出才會回報完成。串流截斷、無法驗證或失敗會回報錯誤。
- **其他五種 CLI** 使用下表的入口，可用 `node bin/office-agent.mjs HOST --help` 查看支援的模型、沙箱與工具限制旗標。提示需作為最後一個引數。宿主沿用操作者既有的登入與權限設定，請選擇本次工作允許的模型與設定。

| 宿主 | 命令形式 |
| --- | --- |
| Cursor | `node bin/office-agent.mjs cursor -p --mode ask --sandbox enabled '提示文字'` |
| Antigravity | `node bin/office-agent.mjs agy -p --mode plan --sandbox '提示文字'` |
| OpenCode | `node bin/office-agent.mjs opencode run --model PROVIDER/MODEL '提示文字'` |
| Grok | `node bin/office-agent.mjs grok -p --sandbox read-only --permission-mode dontAsk --no-subagents '提示文字'` |
| Pi | `node bin/office-agent.mjs pi -p --no-tools --no-session '提示文字'` |

`node bin/office-agent.mjs --list` 可在不呼叫模型時查看這五個程序入口的 executable 是否可用。Pi 除了 PATH 也會檢查 Node 執行檔旁的 npm 安裝位置。Claude Code 與 Codex CLI 的互動式 TUI 可使用[互動接入](INTERACTIVE.md)。IDE 背景工作與未透過接入入口啟動的 session 沿用宿主自己的行為。
