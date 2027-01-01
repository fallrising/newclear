# Zeabur OSS 架構拆解

研究日期：2026-12-28（Asia/Singapore）。唯讀檢視官方 GitHub 原始碼、chart 與文件；未執行上游程式、未連到任何 VPS 或 Kubernetes。

## 版本基準必須分開

- 研究時 `main`：[`3227e9b2a993164956b0ba3e8784c9fa31e96ad6`](https://github.com/zeabur-oss/zeabur/commit/3227e9b2a993164956b0ba3e8784c9fa31e96ad6)，commit 時間 `2026-12-28T14:37:18Z`。
- 公開 Latest release：[`v0.3.15`](https://github.com/zeabur-oss/zeabur/releases/tag/v0.3.15)，發布於 `2026-12-23T11:21:40Z`。tag 指向 [`d46233e4f3ad2f66e084efd0e9fa492bc5372f64`](https://github.com/zeabur-oss/zeabur/commit/d46233e4f3ad2f66e084efd0e9fa492bc5372f64)。
- main 的 `deploy/chart/zeabur/Chart.yaml` 仍標示 chart `0.3.15`、Identity dependency `0.4.0`。**版本字串相同不代表 main 就是已發布 artifact 的內容**。
- 版本由 GitHub app 的 branch／tag refs 與 release API 核對；詳細來源分類見 [sources](sources.md)。發布 artifact 的 bytes／簽章尚未驗證。

## 已核對的 8 個可借鑑設計

### 1. 面板是 Kubernetes 的投影，可移除而不帶走工作負載

Project 是帶 `zeabur.com/project: "true"` 標籤的 Namespace；Service 是 Deployment、StatefulSet 等物件及其關係所形成的視圖。圖的邊來自 ownerReferences、selectors、Ingress/HTTPRoute、env/volume references 和 operator 慣例。面板沒有自己的服務資料庫，實際 desired state 保留在 Kubernetes；Builder、資料庫和備份繼續由相應控制器處理。

- 兩版共通；`zeabur-graph/README.md` 的兩版 blob 完全相同。
- 依據：[release 架構][r-architecture]、[release graph][r-graph]。
- 借鑑：做 `ResourceSnapshot → ProjectProjection`，不要讓自己的 UI schema 成為唯一真相；每筆呈現資料附 `ObjectReference` 和欄位 origin，能回到來源。
- 限制：抽象仍以 Kubernetes 為底層；operator/CRD 未安裝、權限不足或有未知資源時，不等於不存在。移除面板也不能連帶移除仍有工作負載使用的 CRD/operator/PVC。

### 2. 純計算核心與外部 I/O 分離，而且依賴規則可以被機器檢查

`model` 定義資料形狀，`graph` 投影，`gaps` 診斷，`plan` 算變更，`release` 算版本；這些純 crates 不做 I/O。`kube` 是 Kubernetes port，真實 cluster 與 memory fake 是兩個 adapter；API 是組裝層。root Cargo metadata 記錄 levels/pure/modules，官方 `zeabur-oss-levels` 在 CI 檢查依賴方向。

- 兩版共通；main 額外抽出 `zeabur-apply`，release 還沒有這個 crate。
- 依據：[release crates][r-crates]、[release Kubernetes port][r-kube]、[main crates][m-crates]。
- 借鑑：Kernel 定義自己的 `ClusterReader`、`ChangePlanner` 等窄介面，Newclear lab 放 Kubernetes adapter 和 fixture；先確保相同 snapshot 得到相同結果，再加部署能力。
- 限制：這是實作可維護性的設計證據，不是安全或生產可用性的證明；本次沒有執行其 CI。

### 3. Plan/Review/Apply 保留同一份具體寫入，並處理競態和部分成功

Planner 回傳將送出的 writes 與 before/after 差異；apply 接回 reviewed writes，檢查資源、名稱、namespace 範圍，再以使用者身分 dry-run 和寫入。Patch 帶 version/generation 前置檢查；刪除帶 UID/resourceVersion。讀取後有人改動就拒絕覆寫。多物件不是交易：後段失敗會留下前段寫入，回報 applied 與 unknown。

- release 的實作在 [`crates/zeabur-api/src/projects/writes.rs`][r-project-writes] 和 [`crates/zeabur-api/src/writes.rs`][r-writes]。`send()` 對同一批中每個 object 的第一筆 write dry-run，再依序 write；依賴前一階段新建物件的寫入另分階段。
- main 的 [`crates/zeabur-apply/src/run.rs`][m-apply] 統一 executor，明確實作 `Stopped { applied, step, dry_run, sent, error }`，並辨識回答遺失等不確定結果。
- 借鑑：我們的 `ChangePlan` 應包含 target、preconditions、effects、data-loss warnings、approved artifact；執行回報 `applied / refused / outcome-unknown`，中斷後先讀回現況，不能直接重送。
- 限制：dry-run 不能把跨物件寫入變成原子交易；更不等於通用自動 rollback。`zeabur-apply` 的 main API 不能直接當成 v0.3.15 API。

### 4. 尊重其他管理工具的所有權

`zeabur-plan` 只計算最小寫入，辨識 Helm、Argo CD、Flux 的管理資訊。一般服務設定變更拒絕直接修改這些工具管理的物件，重新啟動例外；指引使用者回到 Helm values 或 Git source。

- 兩版共通，plan README 的兩版 blob 完全相同。
- 依據：[release plan][r-plan]、[release rollback 文件][r-rollback]。
- 借鑑：自己平台的 `OwnershipPolicy` 決定變更的 authoritative destination：直接 API、Helm values 或 Git PR；將 conflict 變成可理解的操作建議。
- 限制：這不表示上游每一條底層 write primitive 永遠禁止 force；原始碼存在經審閱的 field takeover 形態。可準確說「一般 planner 對已由 GitOps/Helm 管理的物件設邊界」，不要擴大成絕對保證。

### 5. 登入者權限是資料存取邊界，未讀到與不存在要區分

`ClusterAccess::for_request` 提供登入者的 cluster client，由 kube-apiserver 做授權。投影中不放 Secret values；reveal 是明確操作。權限不足的 kind 用 unreadable 表示；component detection 若無法看全叢集就拒絕作完整判斷。一般 cluster reads 不做跨使用者共享快取，避免其他人看過的資料洩漏給當前使用者，也避免撤權後仍從快取取得舊答案。

- 依據：[release API README][r-api]、[main access.rs][m-access]。
- 借鑑：`ReadResult = Available | NotInstalled | Forbidden | Unknown`，投影只能承接允許看到的資料；不把管理員 client 偷藏在一般操作路徑。
- **文件落後於 chart 的重要例外**：v0.3.15 架構文件聲稱 SA 沒有 Role、Pod 不掛 SA token，但同 tag 的 [terminals.yaml][r-terminals] 給 tools namespace pods/exec 等權限，[catalog.yaml][r-catalog-rbac] 給單一 ConfigMap get/patch，[deployment.yaml][r-deployment] 手動掛 projected terminal token。`automountServiceAccountToken: false` 不能被解讀成完全沒有 token。main 更增加 `ownAccess.projectHistory`。以固定版本 chart/實作為準，不應聲稱產品沒有自身權限。

### 6. Provider module 宣告讀什麼，核心只處理共同能力

modules 宣告 id、capability、所需 K8s 資源/HTTP API，再由 composer 以登入者權限讀取。Provider module 將資料轉成 typed view。備份抽象只共用 target/schedule/outcome，restore 保留 provider 特性；資料庫也是共同狀態、成員、連線、備份與 provider-specific 功能分開。

- 兩版皆有，但 provider 清單不同。release 已有 metrics-server、Prometheus API、CNPG、MOCO、MariaDB、Dragonfly、Percona、Velero/K8up、Longhorn 等。main 增加 KEDA、blackbox-exporter、Trivy 等，不能寫成 release 已具備。
- 依據：[release modules][r-modules]、[main module types/list][m-modules]。
- 借鑑：可用來設計 SLF4J 類的能力介面。先抽出多個實作真正共有的語義，不提前把備份、還原、拓樸、HA 包成一個大而空的 interface。
- 限制：modules 是編譯時顯式清單，不是 runtime 可插拔插件市場。

### 7. 診斷是規則與證據，可交給人或 AI 解釋

`gaps` 依 projected services、snapshot、events 回報 cause、reason、fix、evidence、fault owner；網路診斷分 DNS、入口、憑證、路由、Service、端口、Pod readiness。相同 cluster 原因會關聯受影響服務，避免把一個底層事故列成大量獨立故障。字句使用穩定 key + parameters，前端負責本地化。

- release 有 incidents/link；main 已改成 problems 合併/排序，且規則清單有變。
- 依據：[release gaps][r-gaps]、[main gaps][m-gaps]。
- 借鑑：`Diagnosis { ruleId, evidence, affectedResources, nextAction, responsibleRole }`；可讓 AI 協助解釋，但診斷結論本身先由可重播的規則生成。
- 限制：這不是任意故障的 root-cause 證明。變更發生在故障之前只表示時間相關；讀權限不足和資料過期要保留 unknown。

### 8. 變更歷史、rollback 與資料 restore 分清楚

workload 部署歷史由 ReplicaSet/ControllerRevision、events、managedFields、container status 組成；rollback 換回 Pod template。ConfigMap/Secret 內容及資料庫/PVC 資料不會跟著回復，GitOps 管理的 workload 要回到其來源回滾。metrics-server 只有即時用量，歷史依賴另外的 metrics/log store。

- 依據：[release rollback][r-rollback]、[release writes 讀取修訂][r-release-read]、[release timeline][r-timeline]。
- Template revision 是另一套純邏輯：release 的 immutable Secret + CAS ConfigMap index 宣稱未完成 attempt 會阻擋併發 writer、failed attempt 不移動 active number；main 改成 index 先寫、active 可部分套用，因此兩版復原語義不同，不能混寫。
- 依據：[release template revision][r-release]、[main template revision][m-release]。
- 借鑑：把 `DeploymentRollback`、`ConfigurationRestore`、`DataRestore`、`AuditLog` 設為不同責任。本 lab 應驗證 rollback 後仍要補回 Secret/ConfigMap 的案例。
- 限制：managedFields 是欄位管理者資訊，不是不可竄改的完整操作審計；events/舊 revisions 超過保留期就無法重建。

## 宣傳文字與可確認實作的界線

- 「讓 AI 部署」：已確認官方有給 Agent 的 skill、kubectl/zeaburctl 操作流程，要求出示改動、確認後套用、只把登入/管理員連結交給人。這不能被擴寫成面板會自行保證所有 AI 變更正確，或每個任意 kubectl 都受到面板 approval gate 強制管控。[官方 skill][m-skill]
- 「主機故障服務移走」：需要 Kubernetes/儲存/資料庫 topology 一起成立；單 VPS 與 local-path PVC 不構成 HA。面板存在不會自動複製資料。
- 「30 MiB memory budget」：main values 的註解是 Zeabur process 預算，不能當整套 K3s+Identity+operators+metrics/log stack 的主機 sizing。
- 「無資料庫」：指面板沒有額外的 app DB，仍在 K8s Secret/ConfigMap 存設定與 revision，也依賴 cluster datastore。
- 授權是 [Apache-2.0][license]。可研究設計與依其條款重用；若複用程式碼，保存來源與授權/聲明並標示修改，與自行重作抽象應明確區分。未檢查所有第三方子專案授權。

## 建議留到 VPS lab 的驗收（本次未執行）

1. 建立可拋棄專案：用 kubectl 改一個非機密欄位，確認 UI 同步並能指回來源物件。
2. 產出一份 plan 後用第二個 client 修改同物件，確認 stale apply 拒絕且不覆蓋。
3. 刻意製造 admission 拒絕、部分寫入和回答遺失案例；核對 applied/unknown 與讀回結果，不盲目 retry。
4. 授權及撤銷 viewer/developer，確認跨專案、Secret reveal、tools pod 和歷史讀取皆依實際角色。
5. 回滾 workload，確認 Pod template 回復但 ConfigMap/Secret/資料維持現值；再獨立演練 restore。
6. 在備份與記錄齊備的測試 cluster 移除面板，確認仍需要的 operator/controller/workload/PVC 保留。

[r-architecture]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/docs/zh-TW/reference/architecture.mdx
[r-crates]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/docs/internal/crates.md
[r-graph]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-graph/README.md
[r-kube]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-kube/README.md
[r-project-writes]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-api/src/projects/writes.rs
[r-writes]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-api/src/writes.rs
[r-plan]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-plan/README.md
[r-api]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-api/README.md
[r-modules]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-modules/README.md
[r-gaps]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-gaps/README.md
[r-rollback]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/docs/zh-TW/configure/restart-rollback.mdx
[r-release-read]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-api/src/projects/writes/releases.rs
[r-timeline]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-timeline/README.md
[r-release]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/crates/zeabur-release/README.md
[r-terminals]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/templates/terminals.yaml
[r-catalog-rbac]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/templates/catalog.yaml
[r-deployment]: https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/templates/deployment.yaml
[m-crates]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/docs/internal/crates.md
[m-apply]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/crates/zeabur-apply/src/run.rs
[m-access]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/crates/zeabur-api/src/access.rs
[m-modules]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/crates/zeabur-modules/src/lib.rs
[m-gaps]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/crates/zeabur-gaps/README.md
[m-release]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/crates/zeabur-release/README.md
[m-skill]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/skills/zeabur-oss/SKILL.md
[license]: https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/LICENSE

## 從研究走向實驗

以上是固定來源的閱讀結果，沒有執行上游 runtime。對應驗收見 [experiments](experiments.md)，自有抽象邊界見 [reimplementation](reimplementation.md)。
