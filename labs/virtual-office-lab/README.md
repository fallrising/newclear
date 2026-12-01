# Virtual Office Lab

虛擬辦公室把 Agent 自己上報的狀態呈現在唯讀 Three.js 場景和文字清單。點選角色可以查看固定摘要、狀態與更新時間。公開投影只包含核准的名冊和活動類別，自由摘要、提示、命令與輸出留在執行端。

## 先看本機示範

使用 Node 22.13 以上，從本目錄執行：

```sh
npm ci --ignore-scripts
npm run demo
```

開啟 <http://127.0.0.1:8787>。示範狀態來自隔離的模擬資料。Three.js 與其他資產均由本機提供。WebGL 不可用時可使用文字清單。

## 接上真實 Agent

平常直接使用 `claude` 或 `codex` 的操作者，可先[為互動 Bash 啟用辦公室](docs/INTERACTIVE.md)。之後在同一個 TUI 連續提問、中斷及繼續工作，席位都會更新。

1. 依 [RUNBOOK](docs/RUNBOOK.md) 為本機產生獨立的憑證與名冊設定。
2. 停止示範後執行 `npm run dev`。打開同一網址，新環境會顯示尚未回報的角色。
3. 依 [Claude Code 接入手冊](docs/CLAUDE.md) 為一個前景 session 啟用原生 hooks。工作開始、工具請求、完成與錯誤會出現在同一頁。其他 shell 工具可選用 [office-report](docs/API.md) 或 [office-run](docs/LIFECYCLE.md)。
4. 要依宿主顯示七個獨立的座位，請使用[本機 Agent 接入手冊](docs/LOCAL-HOSTS.md)。Claude 與 Codex 使用原生事件，Cursor、Antigravity、OpenCode、Grok、Pi 使用前景程序事件。
5. 保持頁面可見以接收約每 15 秒一次的更新。資料過期時保留警示；斷線時顯示最後成功時間。辦公室內的完成指該回報來源的工作狀態，由原工作系統負責交付與審核。

## 開發與驗收

- `npm run check`、`npm test`、`npm run build` 檢查程式、契約及獨立的網頁輸出 `dist-office/`。
- `npm run test:runtime` 以本機 SQLite Durable Object 驗證併發、重啟、去重與限流。
- 設定 `OFFICE_CHROME` 為 Chrome 執行檔後，執行 `npm run test:browser` 和 `npm run test:scene` 驗證文字頁、3D、手機 viewport 與 WebGL 備援。
- [主線驗收](SUCCESS.md) 與 [任務板](docs/tasks/BOARD.md) 記錄證據與公開部署關卡。目前交付範圍為本機使用，正式環境與 usable tag 另待 owner 決定。

[設計規格](SDD.md) · [呈現規則](docs/PRESENTATION.md) · [Grok Bot 交接提示詞](prompts/grok-bot.md)
