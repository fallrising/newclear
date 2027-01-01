# 學習儀表板設計任務板

## T-0001：三款 demo、規格描述與知識樹

- 來源：owner 直接交辦；[Issue #1376](https://github.com/fallrising/newclear/issues/1376)。
- 承接：主導 agent 負責整合、索引、GitHub app 交付及回讀；文件與 runtime worker 各自使用獨立 branch/worktree；獨立 reviewer 唯讀驗收候選版本。
- 分支：`lab/learning-dashboard-design-20270101`；newclear 基準 `e440ae239c51a1b98b5c1769c5719714f6af8a33`。
- 本輪整合最新 main：`02053606dc63b080890382ce89e1ce251c2f01b1`；保留同期新增 lab 與索引，根治理規則未變。
- 需求與驗收：[SUCCESS](../../SUCCESS.md)、[SDD](../../SDD.md)。
- 原始 demo 版本：`bf26b926ea3f21954d96c024801d9fd1334f8921`；僅移植合成資料、程式及原創素材，不帶入部署識別、憑證或使用者資料。
- 規範來源：newclear 基準的 `AGENTS.md`、`README.md`、`docs/project-success.md`、`docs/specs/monorepo-ci.md`、`docs/specs/llms-txt.md`、`docs/taxonomy.md`、`docs/portfolio-doc-tiers.md` 已讀全文；desk `09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 `docs/delivery-and-handoff.md` 與 `docs/governance-contract.md` 已讀全文。
- 授權：實作、必要檢查、Draft PR、正常合併與任務板結案；沒有新部署、既有網站修改、release/tag 授權。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-1 | 三款 demo 原始碼與可攜執行／匯出 | AC-01 | in_progress | 2027-01-01T05:16:43Z | — | 2027-01-01T05:36:42Z |
| T-0001-2 | 八項規格、可複用描述模板及 SDD | AC-02 | in_progress | 2027-01-01T05:16:43Z | — | 2027-01-01T05:36:42Z |
| T-0001-3 | 知識樹、問題與實作導航 | AC-03 | in_progress | 2027-01-01T05:16:43Z | — | 2027-01-01T05:36:42Z |
| T-0001-4 | 資料、主角、期限、匯出及視覺證據核對 | AC-04 | in_progress | 2027-01-01T05:16:43Z | — | 2027-01-01T05:36:42Z |
| T-0001-5 | 索引、獨立審查、CI、PR 合併及回讀 | AC-05 | in_progress | 2027-01-01T05:16:43Z | — | 2027-01-01T05:36:42Z |

## 交接

原始碼、規格、知識樹、本地 gates、獨立程式／文件審查與本輪瀏覽器驗收完成；Draft [PR #1382](https://github.com/fallrising/newclear/pull/1382) 已建立；final review 指出的 C320 學伴避讓已修正並回讀，下一步為最終 CI 與正常合併回讀。合併後另以只改任務板的 PR 補實際合併時間與 `done`。
