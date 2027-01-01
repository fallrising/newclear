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
| AC-1 | Given 空白 lab；When init、再次 init、異常狀態；Then 私有 state、重入不換密碼，symlink／錯誤 project 被拒絕。 | passed | 2027-01-01 `make check` 的 11 個離線測試通過。 |
| AC-2 | Given 預設及選配 Compose；When check 與真實 Compose 解析；Then Web 只 loopback，DB/guacd/fixture 無 host port，映像固定，預設網路 internal。 | pending | 靜態 policy check 通過；worker 無 Docker，Compose 解析交 CI。 |
| AC-3 | Given 真實核心服務；When Web login 與權限 smoke；Then 自訂管理員成功，預設帳密拒絕，viewer 不能新增或讀未授權連線。 | pending | `make integration`；尚未於 worker 執行。 |
| AC-4 | Given 真實合成 fixture；When SSH/VNC WebSocket tunnel 輸入及錯誤 SSH key；Then 唯一標記成功，key 不符拒絕，測試 token 清理。 | pending | `make integration`；尚未於 worker 執行。 |
| AC-5 | Given 初始化後的 lab；When down 再 up，明確 reset；Then 帳號／connection IDs 保留，僅確認後刪本 lab 資料。 | pending | integration 已實作；尚未於 worker 執行。 |
| AC-6 | Given 真實 VM／手機；When 按 runbook 操作；Then 同一桌面、手機互動、RDP 憑證及故障／分享／錄影邊界符合記錄。 | pending | [人工 runbook](docs/runbook.md) 尚未執行。 |

## 現況與缺口

2027-01-01 isolated worker 草稿通過 11 個 Python unittest、Compose 靜態政策、Node 語法與 shell 語法檢查。worker 沒有 Docker，因此沒有把 mock 或語法通過當成服務可用。主導整合後須記錄 scoped CI 的實際 commit、run URL 與容器 smoke 結果，再更新相關 AC。

映像固定為已查證 tag，未取得 registry digest；fixture apt 套件未鎖完整版本。WebSocket smoke 不繪製畫面，也不代表手機 UX 已通過。

## 啟動與驗證

啟動步驟與清理邊界見 [README](README.md)。`make check` 驗離線邊界；`make integration` 在新 checkout 執行真實登入／權限、SSH/VNC tunnel 與 down/up 保留資料。工作紀錄：[任務板](docs/tasks/BOARD.md)。程式或設定改變後，重跑受影響 AC。

## 可用版本

`usable_tag: none`。本次只交付第一階段 lab；不發布 usable tag，不宣稱真實私網／手機驗收完成。合併與發布證據由主導在 PR 與本文件補入。
