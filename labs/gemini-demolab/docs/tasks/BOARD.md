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
| T-0001-1 | 固定完整上游、保留授權與逐檔來源 | AC-01 | done | 2026-12-28T15:14:27Z | 2027-01-01T05:12:52Z | 2027-01-01T05:13:08Z |
| T-0001-2 | 四技能繁中導覽、提示詞、專案內取用與更新說明 | AC-02 | done | 2026-12-28T15:14:27Z | 2027-01-01T05:12:52Z | 2027-01-01T05:13:08Z |
| T-0001-3 | 離線完整性、負例、實際複製與腳本靜態驗證 | AC-03 | done | 2026-12-28T15:14:27Z | 2027-01-01T05:12:52Z | 2027-01-01T05:13:08Z |
| T-0001-4 | 索引、獨立審查、CI、PR 回讀與授權合併 | AC-04 | done | 2026-12-28T15:14:27Z | 2027-01-01T05:12:52Z | 2027-01-01T05:13:08Z |

## 交接

[PR #1361](https://github.com/fallrising/newclear/pull/1361) 已合併至 main，四項 AC 已完成。
固定快照、繁中 README、12 次複製與拒覆寫、9 項離線測試、根索引、workflow lint 及獨立審查證據見 [evidence](../evidence/README.md)。
後續使用直接由 [README](../../README.md) 選擇技能及目標專案；M1 固定來源與離線入口已交付，外部模型／生圖／網站 runtime 維持原未驗範圍。

## 合併收尾

- GitHub 回讀：PR #1361 `merged=true`、`state=closed`；合併時間 `2027-01-01T05:12:52Z`，merge commit [`2035674a263ac2358b47fbd113f56c8be9676684`](https://github.com/fallrising/newclear/commit/2035674a263ac2358b47fbd113f56c8be9676684)。四列 `end` 均使用此實際合併時間。
- 合併前 head：`052e2e094dfa5c22c910d63fdc854281fdaab969`，整合 main `6bdc7970125418a865e832d0520858a002325ea9`。GitHub app 以兩個 parent 建立正常 merge commit，使用 expected_sha、force:false 更新工作分支。
- 已驗證與獨立審查的 tree、遠端 head tree、實際 merge tree 均為 `ee4962f934a909ad9be513fac5e39f6b57de7ee9`。README 與 lock 回讀一致，main 的 14,041 個既有檔案完整保留。
- 本次完整 checkout 重跑：`make -C labs/gemini-demolab check` 22 檔／4 skills／9 tests 通過；`scripts/check_indexes.py` 70 contracts／11 llms 通過；actionlint 1.7.12 的 53 workflows 與 staged whitespace 通過。
- 獨立 reviewer：ACCEPT，覆核 exact tree、41 個預定路徑與來源未變；另重跑 lab gate、根索引及 whitespace 通過。
- 上述合併前 head 的四項 CI 全部成功：[Gemini DemoLab offline checks](https://github.com/fallrising/newclear/actions/runs/53092876434)、[Project success contracts](https://github.com/fallrising/newclear/actions/runs/53092876338)、[llms.txt CI](https://github.com/fallrising/newclear/actions/runs/53092876332)、[Workflow static validation](https://github.com/fallrising/newclear/actions/runs/53092876336)。
- 收尾依據：根 AGENTS @ `2035674a263ac2358b47fbd113f56c8be9676684` 的結束條件。本次後續 PR 僅修改本任務板，將已合併的 T-0001 記為 done；主導 agent 認領此記錄收尾，正常 PR 檢查與合併後回讀。
