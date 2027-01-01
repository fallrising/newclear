# 從 Zeabur 實驗提取自己的平台能力

這是 M2 方向，不是已完成的產品或現在授權的開發。原始設計依據與版本限制見 [architecture](architecture.md)。優先抽出能用假資料重播、能替換實作的能力，等 M1 結果出來再決定投入。

## 建議抽象與責任

| 介面／資料型別（提案） | 責任 | 刻意不承擔 |
| --- | --- | --- |
| `ResourceReader` | 依呼叫者權限讀 metadata／狀態，回傳版本與來源 | 不取得全域 admin 再在 UI 隱藏資料 |
| `ResourceSnapshot`／`ProjectProjection` | 從不可變快照推導 workload、服務、路由、storage 及關係 | 不成為另一份永遠要同步的 desired-state DB |
| `Diagnosis` | `ruleId`、evidence、affected resources、unknown 原因與下一步 | 不把時間相關當已證明根因，不讓 LLM 自訂成功判定 |
| `ChangePlanner`／`ChangePlan` | 輸出具體 writes、version preconditions、effects、成本／資料風險、所需權限 | 不直接操作主機，不重新解釋已批准內容 |
| `ApprovalRecord` | 將人類批准綁到精確 plan、target、身分、有效期與範圍 | 不因聊天曾說「好」而永久放行任意計畫 |
| `ChangeExecutor`／`ApplyReceipt` | 驗前置條件、執行、列出 confirmed／refused／unknown、副作用讀回 | 不假裝跨系統交易或自動恢復；不持有全部 provider 管理權 |
| `OwnershipPolicy` | 決定直接 API、Helm values 或 Git PR 才是正確變更來源 | 不任意接管 GitOps 管理欄位 |
| `ProviderCapabilities` | 列出實作支援的 read／plan／apply／backup／restore 及限制 | 不把 DB restore、VM restore、PVC restore 塞成語義模糊的一個按鈕 |

這些名稱是我們的契約草案，不是 Zeabur 提供的 SDK API。最小共同抽象可以服務不同 provider，provider 特有能力透過顯式 extension 呈現。先有兩個真實用途再統一介面，不為「以後可能換」預設無限插件。

## 開發順序與停止條件

| 步驟 | 最小產物 | 驗收／停止點 |
| --- | --- | --- |
| 1：唯讀投影 | 由固定、去敏的 K8s snapshot 產生專案／服務／依賴與來源引用 | 同輸入同輸出；Forbidden／Unknown／Absent 分開；Secret 值不進圖 |
| 2：證據診斷 | 先做 missing endpoint／readiness／route 三類規則 | 正負例與缺資料案例可重播；推論與觀測分開 |
| 3：離線變更提案 | 只支援一種有界變更，如擴縮；產生精確 diff／前置條件 | 無執行權；版本競態拒絕，批准與 plan 可對帳 |
| 4：隔離執行 adapter | 經 Controller／Gateway 執行同一份 plan | E11–E14 類真環境案例通過，partial／unknown 有恢復路徑 |
| 5：第二個 provider | 對照現有平台／主機能力的另一個實作 | 共同語義成立才萃取 interface；差異無法隱藏就保留 extension |

可以考慮由 `kernel` 管理私有執行策略、`newclear` 放公開抽象與合成 lab，但這只是責任分工提案；本次不修改其他 repo，也不承諾與既有平台已整合。

## 不建議第一輪複刻的內容

身份提供者、Kubernetes 排程器、etcd、資料庫 operator、憑證簽發或備份引擎已有各自複雜責任。先整合成熟介面，不由 lab 重新實作。多租戶隔離、跨區 HA、Git 建置服務和整套監控堆疊也不要為了畫面完整一起開工。

部署歷史、操作 audit、configuration restore 與 data restore 應分開。一次 plan 成功只證明該次操作的結果；不代表完整資產可恢復，也不表示 AI 產生的任務意圖正確。

## 直接重用與自行重作

上游 [`LICENSE`](https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/LICENSE) 是 Apache-2.0。研究架構、獨立定義自己的契約與 fixture，可保持本 lab 的原創內容；若後續直接複製程式碼、修改檔案或散布衍生成品，先讀並履行該授權的適用條件，保留必要 license／copyright／NOTICE 並標示修改。Identity、Builder、Catalog、第三方映像與素材分別核對，不以主 repo 的授權推定全部相同。

本次沒有 vendor、fork、執行或發布上游成品；M2 的唯一下一步是先依 M1 結果選一個最有價值的抽象，再寫有界 SDD。
