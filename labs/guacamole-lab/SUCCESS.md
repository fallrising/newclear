---
project: labs/guacamole-lab
purpose: 驗證私網瀏覽器遠端工作台、連線權限與可重建資料生命週期
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-01
source_commit: 6a4934d261570ccf52f9047fc4be1837946752d5
---

# 驗收入口

## 主線與範圍

主線是可在本機啟動的私網瀏覽器遠端工作台。範圍詳見 [SDD](SDD.md)：三容器管理工具、合成 SSH/VNC fixture、實際認證／權限／協定輸入與資料生命週期。真實手機／私網 VM 驗收尚未完成，因此 `mainline: incomplete`。

## 驗收條件

| ID | Given / When / Then | 狀態 | 證據／缺口 |
| --- | --- | --- | --- |
| AC-1 | Given 空白 lab；When init、再次 init、異常狀態；Then 私有 state、重入不換密碼，symlink／錯誤 project 被拒絕。 | passed | 2027-01-01 `make check` 的 22 個離線測試通過。 |
| AC-2 | Given 預設及選配 Compose；When check 與真實 Compose 解析；Then Web 只 loopback，DB/guacd/fixture 無 host port，映像固定，後端網路 internal、僅 Web 有 frontend。 | pending | 舊版預設／選配 Compose 解析已通過；本輪加入 publishable frontend 與實際 port 映射驗證，待新 runtime。 |
| AC-3 | Given 真實核心服務；When Web login 與權限 smoke；Then 自訂管理員成功，預設帳密拒絕，viewer 不能新增或讀未授權連線。 | pending | 第三輪已越過服務健康檢查，但 Web readiness 逾時；尚無本項成功證據。 |
| AC-4 | Given 真實合成 fixture；When SSH/VNC WebSocket tunnel 輸入及錯誤 SSH key；Then 唯一標記成功，key 不符拒絕，測試 token 清理。 | pending | 第三輪已越過服務健康檢查，但 Web readiness 逾時；尚無本項成功證據。 |
| AC-5 | Given 初始化後的 lab；When down 再 up，明確 reset；Then 帳號／connection IDs 保留，僅確認後刪本 lab 資料。 | pending | 第三輪 Web readiness 逾時，尚未取得正常重啟驗收。 |
| AC-6 | Given 真實 VM／手機；When 按 runbook 操作；Then 同一桌面、手機互動、RDP 憑證及故障／分享／錄影邊界符合記錄。 | pending | [人工 runbook](docs/runbook.md) 尚未執行。 |

## 現況與缺口

2027-01-01 本機通過 22 個 Python unittest、Compose 靜態政策、Node 與 shell 語法檢查。本機沒有 Docker；真實整合交由 GitHub Actions。

首輪 head `4af096c8f965981b054648b6158819e908913fd9` 的 [runtime CI](https://github.com/fallrising/newclear/actions/runs/53092814937) 在 Service startup 階段失敗（exit 1）。資料庫啟動及 bootstrap 已越過，但未驗證登入、桌面或正常重啟。新增固定 enum 的有界啟動診斷，不輸出原始子程序內容；fixture 等待視窗可見後才設定焦點，並補選配 Compose 的真實解析。這些增補尚待下一輪 CI，不能由時序猜測首輪唯一根因。

映像固定為已查證 tag，未取得 registry digest；fixture apt 套件未鎖完整版本。WebSocket smoke 不繪製畫面，也不代表手機 UX 已通過。

第二輪 head `d40eea2a04292e797bb5d3a21658208ec7a90c2b` 的 [runtime CI](https://github.com/fallrising/newclear/actions/runs/53093913964) 再次停於服務啟動；有界診斷顯示 DB／fixture 健康、Web 運行，而 guacd 為 `running / starting`。實讀 [上游 1.6.0 Dockerfile](https://github.com/apache/guacamole-server/blob/1.6.0/Dockerfile) 確認官方健康檢查間隔為 5 分鐘，超過本 lab 的 120 秒等待上限。Compose 只覆寫間隔為 5 秒，繼承官方 probe、timeout 與失敗判定；尚待下一輪 runtime 驗收。來源 blob 已記入 `upstream-lock.json`。

## 啟動與驗證

啟動步驟與清理邊界見 [README](README.md)。`make check` 驗離線邊界；`make integration` 在新 checkout 執行真實登入／權限、SSH/VNC tunnel 與 down/up 保留資料。工作紀錄：[任務板](docs/tasks/BOARD.md)。程式或設定改變後，重跑受影響 AC。

## 可用版本

`usable_tag: none`。本次只交付第一階段 lab；不發布 usable tag，不宣稱真實私網／手機驗收完成。合併與發布證據由主導在 PR 與本文件補入。

第三輪 head `02a73016243a379430a0a954fdeeacfeeb8e3b3a` 的 [runtime CI](https://github.com/fallrising/newclear/actions/runs/53094662151) 已通過容器健康檢查，之後 Web readiness 120 秒逾時。官方 [Moby 說明](https://github.com/moby/moby/discussions/53256) 與 `libnetwork/endpoint.go` 證實僅連 internal 網路不會建立 host port publishing，指出原本 Web 拓樸的缺口；舊 log 未保留 transport 分類，不能據此排除其他登入問題。本輪加入 Web 獨享的 frontend、保留唯一 loopback port，後端仍 internal；啟動時直接驗證實際映射，並加入固定類別／HTTP status／布林 log 特徵的有界 readiness 診斷。尚待第四輪實測，不將來源核對視為 runtime 成功。
