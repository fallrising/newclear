# 在互動終端使用辦公室

本機的 Claude Code 和 Codex CLI 可以在同一個前景 TUI 連續上報多輪工作。在已啟用的互動 Bash 輸入平常的 `claude` 或 `codex` 即可。新提示會讓席位顯示「思考中」，正常完成顯示「已完成」。在處理中按 Esc、未成功結束時，現有八狀態畫面使用「出錯」。留在同一個 TUI 繼續下一輪即可恢復。瀏覽器約每 15 秒更新，短暫的中間狀態可能落在兩次更新之間。

## 啟用與停用

使用 Linux、互動 Bash、Node 22.13 以上、util-linux 的 `flock`，以及已登入的原生 CLI。本機 Worker 使用七席名冊 `OFFICE_ROSTER=local-agents`。準備操作者所有、權限 0700 的 runtime 目錄，內含獨立的 `content.token` 和 `codex.token`，token 權限為 0600。憑證與終端設定存放在公開 repo 之外。完整設定見[本機宿主手冊](LOCAL-HOSTS.md)。

在想加入辦公室的互動 Bash 執行一次，將下列路徑與埠換為實際值：

```bash
source /path/to/virtual-office-lab/bin/office-shell.bash /path/to/private-runtime http://127.0.0.1:8787
claude
# 離開 Claude 後可啟動另一個宿主
codex
```

同一行 `source` 可放入使用者自己的互動 Bash 啟動檔，讓新終端自動接入。若 shell 已有同名 alias 或 function，啟用器會保留原設定並顯示衝突。執行 `office_detach` 會從目前 shell 移除接入；刪除啟動檔中的該行即可停用之後的終端。要讓已開啟的終端接入，可在該終端執行上述 `source`。已經在跑的 Agent session 維持其啟動時設定。

## 支援的工作

- 兩個席位各自允許一個前景工作，與使用相同 lock 的單次任務入口共用席位。不同席位可以並行。
- 裸命令、單一啟動提示及常用 TUI 參數可上報。例如 `claude --model MODEL` 或 `codex --model MODEL --sandbox read-only`。呼叫沿用原有的登入與工具權限，不另外選擇模型。CLI 子命令、print/exec 工作、pipe、IDE 啟動及其他未支援的參數交給原始執行檔。需要單次上報時請使用[單次宿主入口](LOCAL-HOSTS.md)。
- Claude 使用該次啟動的 Hook 設定，每次提示分別對應原生工具事件與 Stop。對於缺少 Stop 的 Esc，附屬程序只讀所啟動 PID 的原生工作狀態，匹配同一 session 與輪次，觀察到 busy 回到 idle、短暫等候後仍缺少完成訊號才上報異常結束。若 native 狀態缺失或關閉，活躍中斷可能要等 session 結束才能確認。強制殺死所有程序時依既有 stale 規則顯示。
- Codex 在使用者私有臨時目錄透過 Unix socket 連接本次 TUI 與其本機 app server，只觀測帶有使用者提交標記的前景 turn 與工具事件，自動標題及摘要回合不會更新席位。完成、取消與失敗都依宿主結果上報；既有非互動 JSONL 接入仍可獨立使用。
- 宿主的提示、對話、原始 RPC 和工具輸出留在本機與宿主自己的服務之間。Office API 只接收既有固定類別和匿名席位資訊。觀察器不搜尋過往對話檔。正常退出會清理本次的附屬程序及暫存資料；同帳戶原本的宿主歷史仍由各 CLI 自行管理。
