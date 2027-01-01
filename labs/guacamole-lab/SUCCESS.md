---
project: labs/guacamole-lab
purpose: 驗證私網瀏覽器遠端工作台、連線權限與可重建資料生命週期
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-01
source_commit: 5585b026c9f292571d027d8dc53104622c323ae4
---

# 驗收入口

## 主線與範圍

主線是可在本機啟動的私網瀏覽器遠端工作台。範圍詳見 [SDD](SDD.md)：三容器管理工具、合成 SSH/VNC fixture、實際認證／權限／協定輸入與資料生命週期。首階段 AC-1–5 已取得成功證據；真實手機／私網 VM 的 AC-6 尚未執行，因此 `mainline: incomplete`。

## 驗收條件

| ID | Given / When / Then | 狀態 | 證據／缺口 |
| --- | --- | --- | --- |
| AC-1 | Given 空白 lab；When init、再次 init、異常狀態；Then 私有 state、重入不換密碼，symlink／錯誤 project 被拒絕。 | passed | 本機及下列 runtime CI 的 22 個離線測試通過；含錯誤輸出不洩密與不以診斷失敗掩蓋主錯誤。 |
| AC-2 | Given 預設及選配 Compose；When check、真實 Compose 解析與啟動；Then Web 只 loopback，DB/guacd/fixture 無 host port，後端 internal，僅 Web 有 frontend。 | passed | 預設／選配模型解析通過；兩次啟動均實測 `published_loopback_verified: true`。選配外連模型只解析，沒有啟動。 |
| AC-3 | Given 真實核心服務；When Web login 與權限 smoke；Then 自訂管理員成功，預設帳密拒絕，viewer 不能新增或讀未授權連線。 | passed | 兩次 smoke 均回 authentication、default_credentials_rejected、permissions 為 true。 |
| AC-4 | Given 真實合成 fixture；When SSH/VNC WebSocket tunnel 輸入及錯誤 SSH key；Then 唯一標記成功，key 不符拒絕，測試 token 清理。 | passed | 兩次 smoke 均回 ssh_vnc_input、wrong_ssh_host_key_rejected 為 true；唯一標記由實際 fixture 讀回，finally 清理 marker、暫存連線與 token。 |
| AC-5 | Given 初始化後的 lab；When down 再 up，明確 reset；Then 帳號／connection IDs 保留，僅確認後刪本 lab 資料。 | passed | 第二次登入與 smoke 成功，connection IDs 比對得到 persistence: true；integration finally 對自建 project 執行 reset 並以 exit 0 結束。 |
| AC-6 | Given 真實 VM／手機；When 按 runbook 操作；Then 同一桌面、手機互動、RDP 憑證及故障／分享／錄影邊界符合記錄。 | pending | [人工 runbook](docs/runbook.md) 尚未執行，不能由合成 fixture 取代。 |

## 現況與缺口

### 已執行證據

- 真實 runtime：[run 53095459662](https://github.com/fallrising/newclear/actions/runs/53095459662)，job `164416316118`，2027-01-01 05:38 UTC 成功。
- 受測 source commit：`5585b026c9f292571d027d8dc53104622c323ae4`；tree：`91bedfe8ec3b6daed7f7095f0a816109715abae1`。本文件更新後的最新 head 檢查與合併事實以 [PR #1373](https://github.com/fallrising/newclear/pull/1373) 為準。
- Ubuntu GitHub runner 上執行官方 Guacamole／guacd 1.6.0、PostgreSQL 16.16 與真實 OpenSSH／Xvfb／x11vnc fixture，Node.js 24.18.0；沒有把 mock 當成認證或桌面驗收。
- 本機 Python 3.12.16、Node.js 24.24.0：22 個 unittest、Compose 靜態政策、Node／shell 語法通過；本機沒有 Docker，真實容器證據來自上述 CI。
- 完整 checkout 的 70 個 project-success contracts、11 個 llms.txt 導覽、53 個 workflow 靜態檢查與 staged whitespace 通過。獨立 reviewer 對 runtime source tree 的網路／診斷修正審查通過。

### 修復歷程

| 受測 head／run | 觀測與處理 |
| --- | --- |
| `4af096c8f965981b054648b6158819e908913fd9`／[53092814937](https://github.com/fallrising/newclear/actions/runs/53092814937) | Service startup 失敗，原始內容抑制。補上有界 service／fixture 診斷，fixture 等待視窗可見後設定焦點；不能單憑此輪認定唯一根因。 |
| `d40eea2a04292e797bb5d3a21658208ec7a90c2b`／[53093913964](https://github.com/fallrising/newclear/actions/runs/53093913964) | DB／fixture 健康、Web running、guacd running／starting。上游健康檢查間隔五分鐘超過 lab 的 120 秒等待；只將 interval 改為五秒，保留官方 probe／timeout／失敗判定。 |
| `02a73016243a379430a0a954fdeeacfeeb8e3b3a`／[53094662151](https://github.com/fallrising/newclear/actions/runs/53094662151) | 已越過容器健康檢查，Web readiness 超時。Moby 來源指出只有 internal network 不會建立發布映射；加入 Web 獨有 frontend、實測 loopback mapping 與有界 readiness 診斷。舊 log 沒有 transport 分類，不把推論冒充直接觀測。 |
| `5585b026c9f292571d027d8dc53104622c323ae4`／[53095459662](https://github.com/fallrising/newclear/actions/runs/53095459662) | 上述修正後，實際 loopback、登入／拒絕、SSH／VNC 輸入、錯誤 host key、正常重啟與清理全部通過。 |

來源：[Guacamole 1.6.0 Dockerfile](https://github.com/apache/guacamole-server/blob/1.6.0/Dockerfile)、[Moby internal network 與發布埠說明](https://github.com/moby/moby/discussions/53256)，實讀 blob 在 [upstream-lock.json](upstream-lock.json)。

### 保留限制

Web 因 frontend 具有 outgoing routing；DB、guacd、fixture 預設仍只連 internal 網路，唯一 host port 綁 loopback。`--private-targets` 僅供選配，沒有自動設定 tailnet route 或目的地 allowlist。

映像固定為已查證 tag，未取得 registry digest；fixture apt 套件未鎖完整版本。WebSocket smoke 不繪製畫面，不代表手機 UX、真實同一桌面接管、RDP 憑證、分享／錄影已通過。

## 啟動與驗證

啟動步驟與清理邊界見 [README](README.md)。`make check` 驗離線邊界；`make integration` 在沒有 `.state` 的新 checkout 執行真實登入／權限、SSH/VNC tunnel 與 down/up 保留資料，最後清理自建 project。工作紀錄：[任務板](docs/tasks/BOARD.md)。程式或設定改變後，重跑受影響 AC。

## 可用版本

`usable_tag: none`。本次交付首階段 lab，AC-6 保留人工真實環境驗收；不發布 usable tag。主 PR 合併後，由只改任務板的收尾 PR 寫入實際合併時間。
