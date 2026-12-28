# Gemini DemoLab 任務板

## T-0001：保留 DemoLab skills 並提供可重現的使用入口

- 來源：owner 直接交辦，將 `google-gemini/demolab` 複製到 newclear lab，補繁中 README 供後續使用。
- 承接：本輪主導 agent；唯讀 upstream reviewer 檢查來源，獨立 reviewer 驗收整合結果。
- 分支：`lab/gemini-demolab-20261228`；newclear 基準 `6a4934d261570ccf52f9047fc4be1837946752d5`。
- 上游：`google-gemini/demolab@19edd061dae1c4d792928177b7b8a16f0de8e7b6`。
- 授權停止點：實作、驗證、commit、push、Draft PR；本輪沒有 merge、deploy 或付費 API 授權。
- 規範來源：newclear 基準的根 `AGENTS.md`、`README.md`、`docs/project-success.md`、`docs/specs/monorepo-ci.md`、`docs/specs/llms-txt.md`、`docs/taxonomy.md`、`docs/portfolio-doc-tiers.md`；desk `09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 `docs/governance-contract.md` 與 `docs/delivery-and-handoff.md` 已讀全文。
- 驗收依據：[SUCCESS](../../SUCCESS.md)、[SDD](../../SDD.md)。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-1 | 固定完整上游、保留授權與逐檔來源（已驗；等 owner） | AC-01 | in_progress | 2026-12-28T15:14:27Z | — | 2026-12-28T15:25:43Z |
| T-0001-2 | 四技能繁中導覽、提示詞、專案內取用與更新說明（已驗；等 owner） | AC-02 | in_progress | 2026-12-28T15:14:27Z | — | 2026-12-28T15:25:43Z |
| T-0001-3 | 離線完整性、負例、實際複製與腳本靜態驗證（已驗；等 owner） | AC-03 | in_progress | 2026-12-28T15:14:27Z | — | 2026-12-28T15:25:43Z |
| T-0001-4 | 索引、獨立審查、CI 與 Draft PR 回讀（已驗；等 owner） | AC-04 | in_progress | 2026-12-28T15:14:27Z | — | 2026-12-28T15:25:43Z |

## 交接

固定快照、繁中 README、12 次複製、9 項測試、根索引與 workflow lint 已通過，獨立審查 ACCEPT。
已建立 [Draft PR #1361](https://github.com/fallrising/newclear/pull/1361)，實作 commit `8ff769e35f4b1c5df0fb81eb7f230bd32cced5c5` 四項 CI 均通過，遠端內容已回讀。
詳細證據與後續文件 commit 的 CI 入口見 [evidence](../evidence/README.md)。
唯一下一步：等 owner 檢視 Draft；若批准合併，再按根規範核對當前 head 與 gates。此次沒有部署或真模型驗收。
任務板須等 PR 合併後才改 `done`；Draft 交付時保留 `in_progress` 並註記等 owner。
