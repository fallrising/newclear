# Portless lab M1

## 需求

回答「Portless 和手改 hosts 有何差別」，以可重現的真實程序／HTTP 實驗支持結論。
本次範圍由 owner 直接指定：在 newclear 新增 lab。驗收編號以 [SUCCESS](SUCCESS.md) 為準。

## 設計

- 依賴鎖定 `portless@0.19.0`，保留 npm registry integrity、gitHead 與查核日；不 fork 或修改第三方套件。
- 使用 Node24 標準函式庫撰寫示範 HTTP server，讀取 `HOST`／`PORT`／`PORTLESS_URL`，回傳 app 身份與實際 listener 資訊。
- lab runner 建立新的 `0700` 私有暫存 workspace，在其中保存獨立 state，啟動真 Portless foreground proxy 與兩個 app；僅 loopback、高位 HTTP，不改 hosts／信任庫。上游可調整內層 state 權限，外層 workspace 保留私有存取邊界。
- 子程序清除繼承的 Portless 分享與全域設定，明確指定 state、TLS、LAN、hosts sync 與 TLD。清理限定本次擁有的程序，不執行全域 clean。
- 整合測試透過真 CLI 與 HTTP 驗證 hostname 分流、重啟換 port、實際 linked worktree 命名、路由移除與錯誤回傳；不重寫代理作為測試替身。
- 自動測試可以使用 `127.0.0.1` 加 HTTP Host header 驗證代理路由，明示這不等於測過使用者裝置的 DNS／瀏覽器解析。

## 非目標與限制

沒有資料庫、Redis、檔案或權限隔離承諾；不作 OS sandbox。沒有部署、公開 tunnel、全域套件安裝、系統服務或憑證信任修改。
HTTPS／WebSocket／MCP 等上游能力只作來源說明，不以本輪 HTTP 實跑證據代替驗證。

## 交付

繁中 README、來源 lock、可執行示範、真實整合測試、必要驗收／任務紀錄、root path-scoped CI 與索引更新。
首次 Git 交付為 Draft PR；2027-01-01 owner 已明確授權合併。release、usable tag 或 deploy 另需授權。
