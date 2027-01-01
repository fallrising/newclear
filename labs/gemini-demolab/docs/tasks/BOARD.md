# Gemini DemoLab 任務板

## T-0001：保留 DemoLab skills 並提供可重現的使用入口

- 來源：owner 直接交辦，將 `google-gemini/demolab` 複製到 newclear lab，補繁中 README 供後續使用。
- 承接：本輪主導 agent；唯讀 upstream reviewer 檢查來源，獨立 reviewer 驗收整合結果。
- 分支：`lab/gemini-demolab-20261228`；原始 newclear 基準 `6a4934d261570ccf52f9047fc4be1837946752d5`；2027-01-01 合併整合基準 `6bdc7970125418a865e832d0520858a002325ea9`。
- 上游：`google-gemini/demolab@19edd061dae1c4d792928177b7b8a16f0de8e7b6`。
- 當前授權：owner 於 2027-01-01 指示「合併PR」；完成 main 整合、必要 gates、獨立覆核、PR #1361 合併與任務板收尾。原 2026-12-28 Draft 停止點已解除；沒有 deploy、tag 或付費 API 授權。
- 規範來源：newclear 基準的根 `AGENTS.md`、`README.md`、`docs/project-success.md`、`docs/specs/monorepo-ci.md`、`docs/specs/llms-txt.md`、`docs/taxonomy.md`、`docs/portfolio-doc-tiers.md`；desk `09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 `docs/governance-contract.md` 與 `docs/delivery-and-handoff.md` 已讀全文。
- 驗收依據：[SUCCESS](../../SUCCESS.md)、[SDD](../../SDD.md)。
- 合併認領：主導 agent 負責整合與 GitHub app 交付；獨立 reviewer 唯讀覆核。2027-01-01 已核對上述來源並重讀適用規範，desk 基準仍為 `09aa008a66383c0326f08f9b1cc699e4b07afcf7`。本次維持 AC-01～04 與固定上游，重跑 lab／根索引／workflow gates；其他 lab 的 main 內容完整保留。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-1 | 固定完整上游、保留授權與逐檔來源；合併前覆核 | AC-01 | in_progress | 2026-12-28T15:14:27Z | — | 2027-01-01T05:10:48Z |
| T-0001-2 | 四技能繁中導覽、提示詞、專案內取用與更新說明；合併前覆核 | AC-02 | in_progress | 2026-12-28T15:14:27Z | — | 2027-01-01T05:10:48Z |
| T-0001-3 | 離線完整性、負例、實際複製與腳本靜態驗證；整合重驗 | AC-03 | in_progress | 2026-12-28T15:14:27Z | — | 2027-01-01T05:10:48Z |
| T-0001-4 | 索引、獨立審查、CI、PR 回讀與授權合併 | AC-04 | in_progress | 2026-12-28T15:14:27Z | — | 2027-01-01T05:10:48Z |

## 交接

固定快照、繁中 README、12 次複製、9 項測試、根索引與 workflow lint 已通過，獨立審查 ACCEPT。
已建立 [Draft PR #1361](https://github.com/fallrising/newclear/pull/1361)，實作 commit `8ff769e35f4b1c5df0fb81eb7f230bd32cced5c5` 四項 CI 均通過，遠端內容已回讀。
詳細證據與後續文件 commit 的 CI 入口見 [evidence](../evidence/README.md)。
當前下一步：整合 main、驗證 candidate 與其最新 CI，通過後按 owner 授權合併 #1361。此次沒有部署或真模型驗收。
任務板須等 PR 實際合併後才改 `done`，`end` 使用 GitHub 的 `merged_at`；最後依根規範另走 board-only PR 收尾。
