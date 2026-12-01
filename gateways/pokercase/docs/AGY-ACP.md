# AGY ACP：明選文字串流（#1322）

這是和 [Antigravity OAuth HTTP](ANTIGRAVITY-OFFLINE.md) 分開的路徑。目前僅 Unix loopback 與 Chat Completions SSE；Pi 用 gateway key 選 `agy-acp/<model>`。不實作工具、圖片、會話重用、模型參數轉譯或跨協定 fallback。請求只接受一則 user 文字和可選在前的 system 文字；目前兩者組成 ACP 的一個文字 prompt，並不是上游獨立 system 指令。

操作者使用 `thinrouter serve --agy-acp-launcher /absolute/path/to/trusted-launcher` 明確啟用。服務會建立或沿用保留名稱 `agy-acp` 的本機連線；如名稱已被其他服務使用則拒絕啟動，不覆寫其憑證。不要建立同名路由遮蔽 `agy-acp/<model>`。沒有 launcher 時該連線不執行。launcher 必須是操作者提供的可信檔案，接收單一 `acp` 參數並執行 AGY ACP stdio。gateway 清空子程序環境，只提供本輪空工作目錄作為 HOME；**這不等於檔案／網路 sandbox**。操作者的 launcher 負責隔離工作目錄、網路、AGY 登入來源和任何子程序；不要將整個主機 HOME 重新掛進去。Router 不讀、匯入或刷新 AGY 憑證，不接客戶提供的命令或路徑。

成功需收到正確會話的文字與對應 `end_turn`，以及已完成的帳本結算；斷流或選擇錯誤不產生 `stop`。單次推論前只預留一筆 `agy_acp_v1` attempt，初始化和選型不算推論。CLI 沒有上游 HTTP status；未驗證的 tokens／成本維持 `null`。取消與時間截止會終止所啟動的程序組。局部文字佇列和單輪時間有界，不是配額／計費政策。

## 驗證

`python3 scripts/agy_acp_pi_smoke.py --gateway <ordinary-binary> --node <node> --pi <pi-cli-js>` 預設使用合成子程序；Pi、gateway、帳本皆為真。先驗證帶工具、圖片和非串流被拒絕、無帳本列，再證實明選文字 `fixture OK`、`stop` 和一筆成功列。`--fake-scenario truncated` 讓 Pi 先收到文字再遇到 ACP EOF，要求 `error` 和一筆 `failed`；`--fake-scenario cancelled` 用 HTTP 客戶端在第一段文字後斷線，要求一筆 `cancelled`。`--live-launcher` 是明確的真實上游 opt-in，只在已授權的專用 launcher 下使用，不在 CI 或預設路徑呼叫，且不能與 `--fake-scenario` 並用。

本次實測：普通 gateway binary SHA256 `547db79c3b93558b2603d3585bd55da50e763d3cee04d83bc50a754648029f5a`，Pi 1.7.0／Node 24.14.0，AGY ACP 1.5.21，`agy-acp/gemini-4-neon-medium`；臨時 loopback gateway，檔案隔離 launcher 只讀掛入 AGY 登入來源，Pi 只有臨時 gateway key。真實請求回 `NEON_OK` 和 `stop`，一筆 finalized `succeeded`、`agy_acp_v1`、實際模型吻合，token／成本／HTTP status 皆 `null`，無重送或 fallback。這不證明其他工具、圖片、帳號或所有 #700 條件。
