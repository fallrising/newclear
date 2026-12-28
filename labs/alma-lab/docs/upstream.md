# 固定 Alma 版本的架構與來源

查核：2026-12-28 UTC；來源 [yetone/alma@33f2be8e8e49b757c16cc49e7852f2dab109e00c](https://github.com/yetone/alma/tree/33f2be8e8e49b757c16cc49e7852f2dab109e00c)，版本0.4.3155。

## 元件與用途

| 目錄 | 上游角色 | 與目前 agent 架構的關係 |
| --- | --- | --- |
| `desktop-native/` | Go＋Mygo native desktop | 人看 agent chats／接手的 UI；不是容器隔離層 |
| `electron/` | headless Node backend：REST、WebSocket、SQLite／Drizzle、AI SDK、channels | agent harness／session 與 provider 接入的主要研究入口 |
| `server-go/` | Go port 持有 port，未移植路由轉 Node child | 不能把 Go binary 當作已完全取代 Node |
| `shared/` | thread ledger、型別、locales、relay 契約 | 本 lab 只執行記憶體訊息合併規則 |
| `ios-native/`、`android-native/` | Swift／Kotlin mobile clients | 遠端查看與回應；本輪不建置 |
| `relay-server/` | mobile relay 部署 | 本輪不連接、不研究或驗證密碼學安全性 |

上游定位是 AI agent harness 及 herdr GUI client，可以顯示 Claude Code／Codex／pi agents，
也有自己的 agent、skills、MCP、browser 與 memory。這是來源的能力描述，本 lab 未逐項驗收。

## headless 的實際要求

上游 package 使用 pnpm10.14.0、Node22+；`build:headless` 會重建 native modules，
建出 server 與 TUI。`bin/server.mjs` 仍依賴 better-sqlite3／node-pty 等 native packages，
不是拷貝一個 bundle 就能完整執行。

預設 server 是 `127.0.0.1:23001`；data dir 預設 `~/.local/share/alma`，可透過
`--data-dir`／`ALMA_DATA_DIR` 指定；SQLite 檔為 `chat_threads.db`。
工具審批預設 auto，因此完整試跑需明確 `ALMA_TOOL_APPROVAL=deny`；
固定版本試跑另設 `ALMA_AUTO_UPDATE=0`。設定存在不代表已做拒絕或恢復實驗。

本輪只用不需要 npm dependencies 的原碼子集；上游 type-only import 在 Node24 執行時移除，
未納入完整型別依賴／tsconfig，沒有宣稱上游 typecheck 通過。

## 已讀來源

下列 URL 全固定同一 SHA，避免 README 與實作版本混用。

- [README](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/README.md)：定位與目錄。
- [package.json](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/package.json)：版本、pnpm、build 與 dependencies。
- [headless 手冊](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/electron/headless/README.server.md)：server 入口、資料與設定。
- [CLI parser](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/electron/headless/cli.ts)：本 lab 的 command／argv／env 行為。
- [subagent 收尾](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/electron/tools/emptySubagentResult.ts)：step budget 與空結果契約。
- [thread ledger](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/shared/lib/threadStateLedger.ts)：live／cache／snapshot 的合併規則。
- [LICENSE](https://github.com/yetone/alma/blob/33f2be8e8e49b757c16cc49e7852f2dab109e00c/LICENSE)：MIT，Copyright2025–2026yetone。完整 App 的第三方 notices 仍各自適用；本 lab 沒有收錄其資產或 native dependencies。

上游 module 的 Git blob ID 已與 GitHub 讀回內容核對，逐檔 SHA-256 則對收到的原始 bytes 計算。
lock 只固定內容，不是 provenance 簽章或安全性證明。
