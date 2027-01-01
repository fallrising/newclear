# Zeabur OSS lab：規格與實驗設計

## 問題與目標

上游提供「把 URL 交給 Agent」的安裝入口，能由建立主機、Kubernetes bootstrap 走到 Helm 安裝與登入。但官方預設包含公開入口、直接 SSH、外部元件與 telemetry；不能直接套入只走私網、每次改動先確認的操作方式。[來源](docs/sources.md)

本 lab 先把安裝條件、架構與安全事實整理成可追查的實驗基線。後續在隔離 VPS／VM 驗證實際行為，最後才挑選可抽象為自有平台能力的設計。

## 範圍與階段

| 階段 | 範圍 | 不包含 |
| --- | --- | --- |
| M0（本次） | 三個官方入口、固定研究版本、架構／安全查核、部署分流與內網 runbook、正負／恢復驗收、續接 prompt、索引與 Draft PR | 任何 VPS／K8s 寫入、建立或報價購買實際資源、管理員帳號、上游 build／runtime、安全稽核、merge／deploy |
| M1（後續） | 一個已批准的隔離目標、真實私網登入與工作負載操作、權限／衝突測試、備份恢復 | 生產遷移、可信任所有 tailnet 節點、完整多租戶／HA 保證 |
| M2（提案） | 用實驗結果選定唯讀投影、診斷、plan／apply 或 provider 的小型原創實作 | 未經實測就複刻完整 PaaS、重造 Kubernetes 或身份系統 |

M0 文件完成不縮小 M1 主線。主線維持 incomplete，只有完整 M1 證據、必要審查與核准後才考慮可用版本標記。

## M0 驗收條件

| AC | Given／When／Then |
| --- | --- |
| AC-01 | Given 三個官方安裝入口與上游 repo，When 核對來源，Then release、main、website commit、檢視日期、版本差異與未驗證 artifacts 可區分。 |
| AC-02 | Given 尚未選定的 VPS／既有 K8s，When 閱讀 runbook，Then 三條路徑、每次變更批准、內網 DNS／TLS／OIDC、管理員手動交接與失敗停止點均具體。 |
| AC-03 | Given 官方事件報告與固定版本實物，When 閱讀安全／架構筆記，Then 事件影響範圍、權限例外、內網限制與可復用設計均有來源，沒有安全保證或版本混用。 |
| AC-04 | Given 後續 M1／M2 目標，When 使用實驗表與續接 prompt，Then 正向、拒絕、版本競態、部分成功、rollback／restore 及自有抽象的責任可分辨。 |
| AC-05 | Given 完整 M0 文件候選，When 執行根索引檢查、公開邊界檢查與獨立審查，Then 無未解阻擋問題，並保留真實 commit、Draft PR、CI 與回讀結果；runtime 明記未跑。 |

## M1 主線驗收條件（未執行）

| AC | Given／When／Then |
| --- | --- |
| AC-101 | Given 已批准的隔離主機與可恢復管理通道，When 完成前置檢查，Then OS／資源／網路／時鐘／K8s 相容性、artifact 來源與批准收據均有記錄。 |
| AC-102 | Given 私網管理面，When 從批准的裝置登入及從外部檢查，Then 瀏覽器／Pod／控制平面 DNS、TLS、OIDC 全部通過，公共 IPv4／IPv6 的管理與服務入口不可達。 |
| AC-103 | Given 核准安裝計畫，When Helm 與元件完成，Then Identity／面板／憑證健康、bootstrap 臨時授權已撤銷、管理員由 owner 建立，敏感輸出未外洩。 |
| AC-104 | Given 兩個假資料專案與不同角色，When 讀取、修改、撤權及跨專案操作，Then 每條 allow／deny 與 network isolation 符合最小授權，沒有用管理員結果代替一般角色驗收。 |
| AC-105 | Given 已預覽的變更，When 發生 stale version、admission refusal 或中途失敗，Then 正常變更可完成，拒絕與 applied／unknown 可回讀，無盲目重試或覆蓋他人變更。 |
| AC-106 | Given 含假資料的 PVC／DB 與可還原備份，When workload rollback 和獨立環境 restore，Then 明確觀察兩者差異，還原資料與來源核對一致，恢復所需憑證可用。 |
| AC-107 | Given 一次完整實驗，When 交接及清理演練，Then 留下去敏版本／設定／結果、下一步與撤回方法，沒有刪除其他 workloads／PVC／operators 或新增未批准費用。 |

具體場景、產物與失敗判定見 [experiments](docs/experiments.md)。

## 架構邊界

```mermaid
flowchart TD
  U[使用者裝置] -->|私網 HTTPS| Z[Zeabur 面板與 API]
  U -->|本人登入| I[Zeabur Identity]
  Z -->|登入者身分| K[Kubernetes API]
  K -->|OIDC discovery| I
  K --> C[控制器與 operators]
  C --> W[測試工作負載與資料]
  G[已批准的 Controller 或 Gateway] -->|核准後操作| K
```

圖中有兩條不同的權限鏈：人的瀏覽器登入，以及執行端的叢集操作。Tailscale 只限制網路可達性；Identity 與 Kubernetes RBAC 仍要各自驗收。面板也有 terminals／catalog 的特定自身權限，詳見[安全研究](docs/security.md)。

## 主要決策

1. 首次優先一個可拋棄節點、現成 container image 與合成資料；不在現有重要工作負載叢集上試裝。
2. 有合適的既有 K8s 就走 Helm 路徑，不為了遵循 VPS prompt 重裝。沒有主機先查當日官方報價；本次不預設供應商與價格。
3. 私網 HTTPS 首選可管理網域的 DNS-01；沒有合適網域時評估專用私有 CA。兩者都需要具體信任鏈與 renewal 驗收。
4. 建置、registry、operators、logs／metrics、backup 各有資源與權限成本，逐項啟用；面板記憶體數字不代表整套叢集需求。
5. 研究版本 pin 與部署 pin 分開。部署前重新查 stable、相依套件與安全修正，版本不同就更新計畫再批准。
6. 先建立可觀察的正向與拒絕案例，再做自有抽象；未驗的 API 形狀、效能與相容性保留 pending。

## 風險、停止與恢復

任一前置檢查失敗、私網信任鏈不通、版本無法核實、準備操作超出批准範圍，停在該 gate。不要以開公開埠、停用 TLS／admission、提升全域權限或卸載重裝解決。

API timeout 可能已有副作用；先回讀物件與 operation receipt，再提出補償計畫。防火牆與認證設定變更保留可恢復通道及變更前副本，回退應恢復原規則，不清空全部防火牆。清理、reboot、撤銷與 restore 都屬獨立需批准的寫入。

## 交付與驗證

M0 依根 `scripts/check_indexes.py`、`git diff --cached --check` 與獨立內容審查；證據分清本地檢查、GitHub CI、審查、runtime。M1 需實際環境與 owner 的帳號建立確認，無法由文件或 mock 補足。進度與唯一下一步見 [BOARD](docs/tasks/BOARD.md)。
