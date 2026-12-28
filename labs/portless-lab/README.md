# Portless lab：名稱、port 與程序生命週期

> 文檔檔位：未分級（[政策](../../docs/portfolio-doc-tiers.md)）。本地 HTTP 實驗；目前交付狀態與逐項結果以 [SUCCESS](SUCCESS.md) 為準。

這個 lab 用固定的真實 `portless@0.19.0`，回答「它和手改 hosts 有什麼差別？」：啟動兩個小型 HTTP 服務，讓同一個 proxy port 按 hostname 分流，再驗證後端 port 改變、Git worktree 命名與程序退出時的路由清理。

這裡保留 lab 自己的 server、runner、測試與說明；Portless 透過精確版本的 npm dependency 與 lockfile 取得，沒有複製或修改上游原始碼。來源見 [upstream.lock.json](upstream.lock.json)，設計與驗收見 [SDD](SDD.md)、[SUCCESS](SUCCESS.md)。

## 快速執行

需求：Node.js 24.x、npm、Git。自動驗收會建立暫時 Git linked worktree；Linux 已完成真實整合驗收；其他平台尚未實跑，見 [驗收紀錄](docs/evidence/2026-12-29.md)。

從 repo 根目錄進入：

```bash
cd labs/portless-lab
npm ci --ignore-scripts
npm run check
npm test
npm run demo
```

依賴安裝需要網路；示範與測試使用本機合成資料。demo 啟動兩個服務：

| 服務 | 預設入口 | 用途 |
| --- | --- | --- |
| web | `http://web.localhost:1355` | 觀察前端服務身份與實際 port |
| api | `http://api.localhost:1355` | 觀察第二個服務走相同 proxy 的結果 |

按 `Ctrl+C` 結束；runner 負責停止自己建立的 app／proxy 並移除本次暫存狀態。不使用全域 `portless clean`。

如果程序無法正常結束、必須強制停止而無法確認後代程序的狀態，runner 會回報清理失敗並保留本次 workspace，不把這種情況當成已完整清理；保留路徑會出現在錯誤中。

若 1355 已被占用，demo 會報錯；明確換一個高位 port：

```bash
LAB_PROXY_PORT=1356 npm run demo
```

`LAB_PROXY_PORT` 只接受 1024–65535。這個 lab 選高位 HTTP，方便不需要管理員權限地重現；因此入口仍有一個共同的 `:1355`。真正要觀察的是兩個 app 的**後端 port 由 Portless 管理**，以及名稱與後端位置的分離。

### `.localhost` 解析不支援時

有些系統解析器或瀏覽器配置不能直接解析 `.localhost` 子網域。可以在另一個終端使用下列命令，不必修改 hosts：

```bash
curl --noproxy '*' --resolve web.localhost:1355:127.0.0.1 \
  http://web.localhost:1355/health
curl --noproxy '*' --resolve api.localhost:1355:127.0.0.1 \
  http://api.localhost:1355/health
```

若換過 proxy port，命令中的 `1355` 一起替換。自動測試同樣直接連 loopback 並送正確 Host header；它驗證真代理路由，不代表驗過每個瀏覽器／作業系統的名稱解析。

## 實驗能看到什麼

| 情境 | 實驗方法 | 要觀察的結果 |
| --- | --- | --- |
| 同一入口、不同服務 | 真 Portless 啟動 web／api，對相同 proxy port 傳不同 Host | 各自回傳正確身份與 backend port |
| 固定 URL、變動的 backend | 停止一個服務，暫占它的舊 port，再用相同名稱重啟 | backend port 改變，公開 URL 保持相同 |
| 多工作副本 | 暫存 Git repo 建立真正的 linked worktree，從該目錄啟動 | URL 帶上 worktree 前綴；不是手填 prefix 冒充偵測 |
| 路由與程序一起結束 | 終止受管 app，再查 routes／發 HTTP request | 舊路由消失，未註冊服務不回傳其他 app 的成功結果 |
| 啟動失敗 | proxy port 已被占用 | 清楚失敗並清理本次資源，不接管已有 proxy |

測試使用實際安裝的 Portless CLI 與 Node HTTP server；沒有用自製 reverse proxy 取代上游。`get` 得到 URL 並不等於服務已就緒，驗收另確認 route 與 HTTP 回覆。

## 和 hosts／Caddy 的關係

| 層次 | 負責的問題 | 本 lab 的對應 |
| --- | --- | --- |
| hosts／名稱解析 | hostname 對應哪個 IP | 瀏覽器的 `.localhost`，或 `curl --resolve` |
| 反向代理 | 收到某個 hostname 時，轉到哪個後端 port | 真 Portless proxy |
| 服務登記與啟動管理 | port 如何選擇、路由屬於哪個程序、何時移除 | 真 Portless CLI／route store |
| 工作副本身份 | 同專案的不同 checkout 如何取得可辨識入口 | 真 Git worktree 命名 |

如果本來就有 hosts + Caddy／Nginx + 憑證 + 啟停腳本，底層原理可以相同。Portless 的實用之處在於把這些協調工作整合成一致入口。只有少量固定服務時，既有靜態設定也可能足夠。

可借鑑的設計：讓使用者與 agent 依賴服務名稱，讓執行層管理 port／PID；路由帶有 owner 與生命週期；驗收分清有名稱、有路由、已監聽與 HTTP 可用。

## 操作範圍

- 使用專案本地 npm 套件，不安裝全域 Portless。
- 每次 run 新建權限 `0700` 的私有 workspace，在其中放獨立 state directory；上游會把內層 state 改成 `0755`，存取邊界由外層 `0700` 保護。清理限定這次建立的程序與暫存檔。
- proxy 與 app 使用 loopback；停用 HTTPS、hosts sync、LAN、分享與 tunnel。
- 清除繼承的 `PORTLESS`／`PORTLESS_*` 後再設定 lab 所需值，避免既有分享設定意外介入。
- 不修改 `/etc/hosts`、CA 信任庫、開機服務或現有 Portless 狀態。
- 這是操作邊界，不是 OS sandbox。不同網址也沒有自動隔離資料庫、Redis、磁碟或 secrets。

`0.19.0` 的 `--unprivileged` 會使用 wildcard bind 再限制來源；本 lab 不使用該旗標。高位 HTTP port 本來就不需升權，正常模式可維持 loopback bind。

## 版本與未驗範圍

2026-12-29 查核時，npm 可安裝的是 `0.19.0`，其 `gitHead` 是 `6491aff0d9f35bef52acbeb2567561df9727ca3c`。研究時的 upstream main 是 `80a0c5bdd10be36e8b3b2a85d83a43f4a736733a`，package 雖宣告 `0.19.1`，npm 尚無該版本。GitHub `v0.19.0` tag 也和 npm gitHead 不同；以 package-lock 的實際發布 bytes 為實跑依據。

因此本 lab 不依賴 main 才有的 `portless/sdk`、`proxy status` 或 `--app-host`。不假定最新官網所有命令都適用於鎖定版本。

本輪不驗證 HTTPS／CA、WebSocket／HMR、MCP、LAN／Tailscale、手機、容器或真正應用程式框架整合。它也不替代認證 gateway 或 production reverse proxy。

## 檔案入口

- [SUCCESS](SUCCESS.md)：AC、結果與限制。
- [本輪驗收紀錄](docs/evidence/2026-12-29.md)：runtime、本地 gates、獨立審查與 CI 狀態。
- [SDD](SDD.md)：M1 範圍與設計。
- [任務板](docs/tasks/BOARD.md)：認領、進度與交接。
- [來源鎖定](upstream.lock.json)：發布套件、integrity 與研究 SHA。
- `src/server.mjs`／`src/lab.mjs`：示範服務與有界 runner。
- `test/integration.test.mjs`：真 CLI／HTTP／worktree 驗收。

## 來源與授權

- [Portless repository](https://github.com/vercel-labs/portless) 與 [npm 發布版本來源](https://github.com/vercel-labs/portless/tree/6491aff0d9f35bef52acbeb2567561df9727ca3c)。Portless 為 Apache-2.0；套件內授權隨 npm dependency 保留。
- [發布版的 loopback／unprivileged 處理](https://github.com/vercel-labs/portless/blob/6491aff0d9f35bef52acbeb2567561df9727ca3c/packages/portless/src/cli-utils.ts)。
- [hosts(5)](https://man7.org/linux/man-pages/man5/hosts.5.html)、[RFC 6761](https://www.rfc-editor.org/rfc/rfc6761)、[Caddy reverse_proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)。
- 本 lab 自行撰寫的程式與文件沿用 repo 根 MIT 授權；不宣稱 Portless 原碼為本 repo 的作品。
