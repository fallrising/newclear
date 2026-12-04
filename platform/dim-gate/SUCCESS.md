---
project: platform/dim-gate
purpose: 以有狀態模擬資料展示跨角色資源申請、發布與故障恢復
kind: application
mainline: complete
usable_tag: usable/dim-gate/v0.1.0
qualification: docs/project-success/qualifications/dim-gate.md
reviewed: 2026-10-21
source_commit: b97319d74f8442b5173ef42be72a0aa757d87df0
---

# DimGate 成功契約

## 主線與範圍

完成線是 [SDD](SDD.md) 承諾的本機 Mock-first 展示產品：RD、Ops、Admin 共用 CMDB 與狀態機，完成目錄配置到回滾。
包含 M0–M5 與已接受 W1–W5；[STATUS](docs/STATUS.md)頂端的最終對帳優先於下方歷史待驗收 checkpoint。

真實雲 provisioning、SSO、telemetry collector、跨企業租戶與任意工作流不在本版。
角色切換及前端 RBAC 是展示模型，不能當正式後端安全邊界；沒有部署或真實雲連線。

本契約核對的是上述來源版本中的文件與程式。
`complete` 只適用明列的主線範圍；沒有延伸為部署或生產保證。

## 驗收條件

下表 `historical` 是原有逐項報告；2026-10-21 已補做 [可用版本資格驗證](../../docs/project-success/qualifications/dim-gate.md)，區分本次重跑與可沿用的歷史結果。
`pending` 保留缺少證據或尚未實作的條件；程式存在不等於通過。

| AC ID | Given / When / Then | 狀態 | 證據或缺少原因 |
| --- | --- | --- | --- |
| AC-01 | Given 三來源 baseline 與角色權限，When 從申請、審批、交付到發布，Then 共用 entity 狀態與稽核一致且拒絕分支可重演 | historical | [STATUS M0–M5](docs/STATUS.md)、[示範指南](docs/DEMO-GUIDE.md) |
| AC-02 | Given 異常發布與關聯資源，When 調查 metrics/log/trace 並回滾，Then incident 依恢復樣本解除且保留稽核 | historical | [M4 契約](docs/M4-INTEGRATION-CONTRACT.md)、[STATUS](docs/STATUS.md) |
| AC-03 | Given W1–W5 工作區，When 操作資源工作單、身份與灰度通知，Then 跨角色隔離、存檔升級與完整流程通過 | historical | [W5 契約](docs/W5-INTEGRATION-CONTRACT.md)、[STATUS](docs/STATUS.md)：426 原生、100 Chromium、12 Firefox/WebKit |
| AC-04 | Given 已合併 demo build，When 量測初始載入與查詢並測隔離，Then gzip、LCP、查詢及 mock HTTP 都在固定預算內 | historical | [STATUS](docs/STATUS.md)：616d67e 合併後 CI、297608 gzip bytes 與 1336 ms LCP |

## 現況與缺口

主線 complete 僅表示明訂的本機示範主線已有歷史驗收。
W5 產品 03c15883、後續 CI 修正 616d67e 的記錄涵蓋跨瀏覽器、效能及隔離。
SDD 舊 W5 未驗收描述已落後於 STATUS 的最終事實，本契約保留可追溯來源。
能力地圖中的後續項沒有 W6 規格，不把尚未立項的真實後端擴充列成本版失敗。

本次新增驗收入口並補做可用資格；未改變 runtime 或原有驗收 oracle。
歷史結果若與現行 source 有相關差異，必須補驗而不能直接繼承。

## 啟動與驗證

[Quickstart](docs/quickstart.md)與[示範指南](docs/DEMO-GUIDE.md)提供重置、角色切換與完整 UI 路線；需要 Node 24 與鎖定 pnpm。

已核對入口：[package scripts](package.json)與 [Guide UI](src/features/foundation/GuidePage.tsx)。
下列提供既有啟動／驗證入口；本次實際執行範圍與結果以資格紀錄為準；
需先完成連結文件中的依賴、設定及適用環境準備。

```sh
pnpm install --frozen-lockfile
pnpm build --mode demo
pnpm preview
pnpm test
pnpm test:e2e
```

執行後應保留來源 SHA、必要設定的非秘密摘要、命令與結果，
並將 runtime 證據逐項對回 AC；不得只用 health 或 exit 0 宣告全部完成。

## 可用版本

本次資格通過，預定標記 `usable/dim-gate/v0.1.0`，範圍與逐命令證據見[資格紀錄](../../docs/project-success/qualifications/dim-gate.md)。
必要 PR CI／獨立審查通過並合併後才發布；不外推 production 或原範圍以外能力。


## FE review Round2 — T-0380 FE2-2 / PR583 (LOCAL_VERIFIED; REVIEW/CI/DELIVERY_PENDING)

Approved DESIGN M1–M3 only: correct demo/base-path capture configuration, add same-tab persona/theme capture and read-only runtime-detail discovery, synchronize review documentation. Product, demo/API, existing e2e, dependencies and CI remain unchanged. Existing workflow correctness stays with native e2e; this unit adds no duplicate workflow assertions.

Acceptance: focused navigation-plan contracts, actual network-none loopback demo launch/capture, three personas × two actual UI themes × three viewports, loaded-page/session preservation and owned cleanup; native lint/typecheck/unit/docs/contracts/CI/demo-build/e2e gates. Preserve browser-health/axe findings as observations without claiming Round3 or product-mainline acceptance. targets is true for the passed original R2 local evidence; final independent review/CI/delivery remain pending.

## T-0001 示範操作交接與圖文手冊

目標是在同一分頁完成多張申請的追蹤、切換身分接手與嚴重事件定位。以相同服務的兩張申請驗證固定追蹤、刷新還原及情境目標一致；以待審申請驗證 Ops 重新授權後取得同一編號，批准與交付仍為獨立操作；以有、無嚴重事件兩種首頁驗證行動入口。繁中使用手冊以候選版本的 headless Chromium 畫面對應實際步驟。驗證採元件檢查、針對性的回歸案例，以及瀏覽器操作與截圖。


T-0001 的 [圖解手冊](docs/USER-GUIDE.md) 包含同一分頁操作的五張 Chromium 截圖。[截圖工作](https://github.com/fallrising/newclear/actions/runs/46712921208) 以候選程式建立 A 與 B，驗證重新整理後仍追蹤 A、Ops 接手相同編號、核准後另行啟動交付，以及首頁事件連結與告警證據編號一致。手機畫面使用 390 × 844。程式候選 c817710b 在 [元件檢查](https://github.com/fallrising/newclear/actions/runs/46712954798) 通過 lint、型別與 430 個單元測試；該次文件檢查記錄了圖片入庫前缺少的五個檔案。完整瀏覽器回歸與跨瀏覽器套件未於本次重跑。最終檢查與合併狀態見 [PR #1309](https://github.com/fallrising/newclear/pull/1309)。

## T-0002 手機導覽中的追蹤申請與下一步

已固定的申請在 390 × 844 畫面須能直接辨識目標與狀態，並從可見範圍內的入口繼續處理。以同一服務的 A、B 兩張申請驗證切換、刷新、鍵盤焦點與 RD／Ops 的導航，另核對不可見、終止與已交付狀態。行動入口只導向既有操作，批准與交付仍須由使用者分別決定。使用相同情境與尺寸重拍手冊、檢查第一屏的入口並保留前後依據。

本輪本機以 Chromium 比較相同 A/B 情境。390 × 844 首屏完整顯示追蹤選單與「開啟待審申請」，以 Tab 可到達入口。申請核准後連回同一張 Ops 單，交付中連結定位到時鐘；交付後恢復完整步驟。434 個單元測試、建置與元件靜態檢查通過；5 個 Chromium 交接、權限、長名稱與事件案例通過。額外的 M5 純鍵盤全旅程在 macOS Chromium 首次切換 Admin 時未成功；原版本 ca39dff7 以相同測試重現。完整跨瀏覽器套件未重跑。前後畫面請見 #1309 的手冊及本版[圖解手冊](docs/USER-GUIDE.md)。

## T-0003 純鍵盤交接

在 macOS Chromium 重演角色選單問題。正式驗收從頁面入口只用鍵盤切換角色，核對兩張相似申請中的指定編號，經 Ops 審批與交付、異常發布到回滾與恢復。模擬資料使用既有 demo engine；角色、授權與狀態由實際 UI 讀回。記錄使用的瀏覽器與輸入方式。

本輪在 macOS 的 headless Chromium（Playwright 1.63）通過 M5 純鍵盤主線。以 Tab 導航，透過原生選單輸入姓名或選項的開頭字元。建立 B 後，Ops 接手的 URL 仍是 A 的編號，身分為 `user-ops`，狀態為待審核。核准後另外啟動交付。兩次發布後注入延遲，經診斷與回滾，每前進 60 ticks 重開同一事件，依序讀回 1/3、2/3、3/3；第三次才完成恢復步驟。八步完成後驗證管理稽核與重置。操作與資料均透過示範工作台；本輪未進行實體鍵盤試用或 Firefox／WebKit 複測。

## T-0004 主機初始化與軟體分發

HOST-01 在 Ops 工作區示範兩種雲端與自建機房的首次註冊，裸機需先完成 OS 裝機。HOST-02 以同一份固定版本的 OSS 交付清單演練 JDK 與 SkyWalking Java Agent，逐機核對結果、失敗重試與重新整理後的狀態。以有狀態的模擬 API、單元測試與 Chromium 操作驗證；正式 Terraform、機房管理網路與安裝器需另接實際執行端。

本機 Chromium 從 Ops 的 CMDB 入口操作四台主機。AWS EC2 及阿里雲 ECS 經模擬建機再註冊，裸機先裝 OS，既有 OS 直接註冊。核對既有 OS 首次下載失敗、該機重試後兩次派送，其餘三機各一次。重新整理後四台均保留 JDK 與目標 JVM 載入探針的模擬回報。本輪 438 項單元測試、主機與 CMDB 的 5 個 Chromium 案例、型別、建置、OpenAPI 及獨立審查通過。[操作手冊與畫面](docs/USER-GUIDE.md#初始化主機並安裝-jdk-與-skywalking)

## T-0005 叢集升級外部交接

K8S-01 從服務資源連到已綁定的示範叢集，核對來源、原生 ID、目前版本、可見服務影響與負責團隊。Ops 指定目標版本及維護時段後交接，RD 可追蹤。K8S-02 外部回報完成時仍顯示原觀測版本；獨立的模擬觀測提供相符版本時才驗證。以權限、舊存檔、重複操作與 Chromium 旅程驗收。

已在本機 Chromium 從 Commerce RD 的 checkout-api / dev 進入同一叢集、核對服務影響並返回原環境。Ops 建立交接，外部回報完成及重新整理後仍顯示 `1-demo`；舊版樣本更新了觀測時間，目標樣本才將共用 CI 更新為 `2-demo`。RD 回到服務頁可讀到驗證結果。440 個單元測試、6 個 Chromium 案例（含 EC2、ECS 的 Agent 安裝模擬及 W2 資源回歸）、靜態檢查與 demo 建置通過。見[操作畫面與步驟](docs/USER-GUIDE.md#追蹤託管叢集的外部升級)。
