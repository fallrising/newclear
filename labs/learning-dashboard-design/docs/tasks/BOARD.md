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
| T-0001-1 | 三款 demo 原始碼與可攜執行／匯出 | AC-01 | done | 2027-01-01T05:16:43Z | 2027-01-01T05:37:51Z | 2027-01-01T05:38:17Z |
| T-0001-2 | 八項規格、可複用描述模板及 SDD | AC-02 | done | 2027-01-01T05:16:43Z | 2027-01-01T05:37:51Z | 2027-01-01T05:38:17Z |
| T-0001-3 | 知識樹、問題與實作導航 | AC-03 | done | 2027-01-01T05:16:43Z | 2027-01-01T05:37:51Z | 2027-01-01T05:38:17Z |
| T-0001-4 | 資料、主角、期限、匯出及視覺證據核對 | AC-04 | done | 2027-01-01T05:16:43Z | 2027-01-01T05:37:51Z | 2027-01-01T05:38:17Z |
| T-0001-5 | 索引、獨立審查、CI、PR 合併及回讀 | AC-05 | done | 2027-01-01T05:16:43Z | 2027-01-01T05:37:51Z | 2027-01-01T05:38:17Z |

## 合併與回讀

- 實作 [PR #1382](https://github.com/fallrising/newclear/pull/1382) 已於 `2027-01-01T05:37:51Z` 正常合併；merged=true、state=closed。
- 實作 head：`99dc7687afb8044ef201f8abdb12a2d8a587ec51`；merge commit：`2c45b2b801c6b8b75688237ada1873ceea12367b`。
- 合併後透過 GitHub app 回讀 commit，再以完整 checkout fetch main；遠端／本地 tree 均為 `d5fdb407a44a79183edac1c763ab67012d4b5051`，與獨立 reviewer 最終 ACCEPT 的 tree 相同。
- 四個 exact-head CI workflow 均 completed/success；沒有以舊 head、空狀態或本地檢查替代遠端 gates。

| CI | 結果 |
| --- | --- |
| [Learning dashboard design lab](https://github.com/fallrising/newclear/actions/runs/53095474791) | success |
| [Project success contracts](https://github.com/fallrising/newclear/actions/runs/53095474848) | success |
| [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/53095474799) | success |
| [Workflow static validation](https://github.com/fallrising/newclear/actions/runs/53095475327) | success |

## 交接

本次依根 AGENTS 的合併後規則，只修改本任務板來記錄 `done` 與實際合併時間。三款示範、文件、知識樹與驗收已進 main；本結案 PR 合併回讀後，再以小型狀態回填 PR 將 SUCCESS／PROJECTS 投影為已完成，不新增任務或擴張本輪 AC。
