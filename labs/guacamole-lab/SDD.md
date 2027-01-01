# Guacamole 私網工作台實驗

需求：[newclear #1367](https://github.com/fallrising/newclear/issues/1367)。Owner 已批准首階段 lab、PR 與合併。來源基準：`6a4934d261570ccf52f9047fc4be1837946752d5`；查核日期：2027-01-01。

## 範圍與設計

實驗問題：能否以一個瀏覽器入口，登入獲授權的 SSH／圖形桌面，並驗證未授權連線、錯誤主機身分與資料生命週期？Web app、guacd、PostgreSQL 使用官方映像。`guacd` 的 4822 與 PostgreSQL 不發布至主機；Web 僅綁 `127.0.0.1`。

database、proxy、fixtures 後端網路為 internal；只有 Web 加入非 internal 的 frontend 以支援 loopback port publishing。Web 具有 egress，DB／guacd／fixture 不加入 frontend。可選 fixture 提供完全合成的 OpenSSH、Xvfb、xterm、VNC 桌面；fixture 沒有 host ports。其 VNC 刻意使用無密碼測試服務，只在 fixture 隔離網路提供給 guacd，不能用於真實桌面。需要真實私網目標時，明確使用 `--private-targets`，為 guacd 加上可對外路由的 targets 網路；此時目的地防火牆／tailnet ACL 必須由執行環境配置，Compose 不宣稱提供目的地 allowlist。

管理工具只使用 local Docker endpoint。每次 `init` 建立隨機 project 名與私有 `.state/`，重複 init 不輪替憑證。資料庫初始化透過 stdin 在交易內載入官方 schema、替換預設管理員與建立受限 DB application role。Web 必須在交易成功之後才啟動，不存在先開預設登入再改密碼的窗口。密碼留在忽略的本地檔案與容器環境，Docker 管理者視為受信任；工具不印密碼、token 或完整 API 錯誤。

`down` 保留所有 named volumes。`reset --confirm <project>` 才刪除該 project 的 volumes 與本地狀態。程式不接受任意 compose file、任意 Docker context 或任意 project 名稱輸入。

## 固定驗收

| AC | Given / When / Then |
| --- | --- |
| AC-1 | Given 空白 lab；When init 及再次 init；Then 產生私有狀態、固定同一 project，第二次不更換密碼；錯誤狀態與 symlink 被拒絕。 |
| AC-2 | Given 啟動設定；When check 與 Compose 驗證；Then Web 僅 loopback、DB/guacd/fixture 無 ports，映像版本固定，後端網路 internal，只有 Web 加入 frontend，實際發布的 port 符合 loopback 設定。 |
| AC-3 | Given 真實三容器；When up 與 smoke；Then 自訂管理員可登入、預設 guacadmin 無法登入、一般帳號不能建立連線或讀取未授權連線。 |
| AC-4 | Given 合成 SSH/VNC fixture；When 經真實 Guacamole WebSocket tunnel 送出鍵盤操作；Then fixture 出現此次唯一標記，SSH 主機 key 不符時拒絕；斷線不留測試 token。 |
| AC-5 | Given 已初始化資料庫；When down 後再次 up；Then 使用者與連線保留；只有明確 reset 才刪除本 lab 資料。 |
| AC-6 | Given 真實私網 VM 與手機；When 按 runbook 操作；Then 驗證同一桌面接管、RDP 憑證拒絕、服務失敗與分享/錄影邊界。此項需真實環境，未執行保持未驗證。 |

AC-1/2 的離線檢查與 AC-3/4 的真實容器 smoke 分開。Node WebSocket smoke 驗證協定及輸入效果，不代替瀏覽器畫面、觸控或使用者體驗驗收。AC-6 不得以 fixture 通過取代。

## 非目標與後續

本階段不部署既有 VPS、不修改 tailnet、不處理公開網站、完整 SSO、HA、Agent 調度、憑證庫、dim-gate 嵌入或 release。Tailscale Serve、TOTP 與錄影先保留人工驗收入口。

## 來源

- [Moby port publishing 與 internal network 說明](https://github.com/moby/moby/discussions/53256)：只有 internal network 不會建立發布映射；frontend 會提供 Web 對外路由。這是 Docker 實作相容性修正，維持 Web loopback 及後端隔離的設計目標。

- [1.6.0 Docker 架構](https://guacamole.apache.org/doc/1.6.0/gug/guacamole-docker.html)：三容器、初始化、guacd 不認證。
- [PostgreSQL](https://guacamole.apache.org/doc/1.6.0/gug/postgresql-auth.html)：資料模型及設定。
- [設定](https://guacamole.apache.org/doc/1.6.0/gug/configuring-guacamole.html)：SSH 主機驗證、RDP 憑證、分享與錄影。
- [TunnelRequest.java 1.6.0](https://github.com/apache/guacamole-client/blob/1.6.0/guacamole/src/main/java/org/apache/guacamole/tunnel/TunnelRequest.java)：smoke 參數對照。
- 原碼與映像來源列於 [upstream-lock.json](upstream-lock.json)。不複製第三方原始碼；SQL 在執行時取自官方映像，保留上游授權。
