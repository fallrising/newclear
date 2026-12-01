# Claude Code 原生 hook

AC-07 的宿主範圍為一個自願加入的前景 Claude Code print session（`claude -p`）。現有 `office-report` 使用 `general` 分類與單一名冊別名上報。驗證依序使用 Node 測試、真 Claude Code 訂閱 session、本機 workerd 的 `/state` 和辦公室畫面。執行成功與故意讓一個無害工具失敗各跑一次，確認失敗後至 session 結束都保留 `error`。

| Claude Code 事件 | 上報行為 |
| --- | --- |
| `UserPromptSubmit` | 新一輪回報 `thinking` |
| `PreToolUse` | 追蹤前景工具請求，依已知工具回報 `terminal`、`coding` 或 `browsing` |
| `PermissionRequest` | 等待權限時回報 `needs-you`，沿用 Claude Code 的權限決策 |
| `PostToolUse` | 確認收到工具結果，必要時從 `needs-you` 回到 `thinking` |
| `PostToolUseFailure`、`PermissionDenied`、`StopFailure` | 回報 `error`，保留至本輪結束 |
| `Stop` | 記下候選完成點。若仍有未完成的工具，回報 `error` |
| `SessionEnd` | print 收到 `other`，且最近一次工具活動之後收到乾淨的 `Stop`，才回報 `done`。已開始但未達條件則回報 `error` |

`done` 表示宿主的前景 print session 已完成回覆並結束，符合 [API](API.md) 的狀態定義。其他 `Stop` hook 可以要求 Claude 繼續。若之後觀測到同一輪工具活動，Claude 必須再次達到 `Stop` 才符合完成條件。Claude Code 在使用者中斷時略過 `Stop`。若程序被強制終止而未執行結束 hook，公開狀態依現有 stale 規則處理。工具請求由 `PreToolUse` 觀測，工具執行與否由其結果事件確認。驗證指令使用單一前景 prompt 與隔離設定。額外的 `Stop` hook 若要求繼續且未觸發可觀測的後續事件，狀態投影無法得知這項決定。

## 一次性啟用

準備 Node 22.13 以上、Claude Code 2.1.317 以上、可信任的空白工作目錄，以及已在本機 workerd 註冊的專用 token 檔。以上報別名 `content` 示範。每次啟動使用本機檔案系統上的新暫存目錄與 settings，並只讓這個 session 上報該別名。設定路徑與憑證檔應在工作目錄之外。範例沿用宿主登入的訂閱。

```sh
# 以下三個值由操作者提供。office_lab 是 virtual-office-lab 的絕對路徑。
office_lab=/path/to/labs/virtual-office-lab
office_origin=http://127.0.0.1:8787
office_token_file=/path/to/owner-only-content.token

office_run_dir=$(mktemp -d)
mkdir "$office_run_dir/work"
OFFICE_URL="$office_origin" OFFICE_TOKEN_FILE="$office_token_file" \
  node "$office_lab/bin/office-claude.mjs" settings "$office_run_dir" content

(
  cd "$office_run_dir/work" || exit
  env -u OFFICE_TOKEN -u OFFICE_TOKEN_FILE -u OFFICE_URL \
    claude -p --restricted --settings "$office_run_dir/settings.json" \
    --strict-mcp-config --no-session-persistence --permission-mode default \
    --permission-prompts none --tools Bash --allowedTools 'Bash(printf office-hook-ok)' \
    -- 'Call the Bash tool exactly once with the command printf office-hook-ok. Then reply with its result.'
)
```

確認 `/state` 或畫面依序收到 `thinking`、`terminal`、`done`。第二次使用新的 `office_run_dir` 與 settings，將 `--allowedTools` 改為 `'Bash(false)'`，提示改為 `'Call the Bash tool exactly once with the command false. Do not retry. Then reply with the exit status.'`。預期收到 `thinking`、`terminal`、`error`，Claude 完成文字回覆後仍保留 `error`。快速工具切換可能落在畫面的兩次請求之間，可在驗證期間從本機高頻讀取 `/state` 或以可控的無害長操作觀察。

設定只為這次啟動生效。結束後刪除本次 `mktemp` 建立的目錄即可移除設定。啟用檔保存上報目的地、公開別名與憑證檔位置。Hook 的工作狀態保存對照事件所需的雜湊、布林值及固定狀態。提示、對話、命令、檔案路徑與工具輸出均不從 hook 輸入寫入狀態檔或送至 office API。保留 [API](API.md) 的獨立 token、版本檢查及限流。同步 hook 使用 Node 內建的 SQLite 鎖依序更新狀態，等候上限 5 秒，程序終止時由核心釋放鎖。等候逾時會留下該 session 的私有標記供後續 hook 回報 `error`。後續 hook 發現上報中斷時也會回報 `error`。工作狀態目錄適用操作者信任的同一作業系統帳號。

事件與 CLI 設定見 [Claude Code hooks 文件](https://code.claude.com/docs/en/hooks) 及 [CLI 文件](https://code.claude.com/docs/en/cli-reference)。SQLite 隨 Node 22.13 起預設可用。 [Node.js SQLite 文件](https://nodejs.org/api/sqlite.html)
