# DeepSeek Harness lab 任務板

## T-0001 — owner 直接指示：建立可執行 DeepSeek Harness lab

主導：Codex。範圍：[SDD](../../SDD.md) M1；monorepo 基準
`78f9bc3595de6b192a0c45027ede09d88222b15e`。採用根 AGENTS、project-success
及 [共用交付規則](https://github.com/fallrising/desk/blob/main/docs/delivery-and-handoff.md)。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 固定上游原碼、來源與授權 | AC-01 | done | 2026-12-28T02:40:08Z | 2026-12-28T02:49:47Z | 2026-12-28T02:49:47Z |
| T-0001-02 | 工作結算與事件 replay | AC-02 | done | 2026-12-28T02:40:08Z | 2026-12-28T02:49:47Z | 2026-12-28T02:49:47Z |
| T-0001-03 | bounded job output | AC-03 | done | 2026-12-28T02:40:08Z | 2026-12-28T02:49:47Z | 2026-12-28T02:49:47Z |
| T-0001-04 | atomic storage 真 filesystem 實驗 | AC-04 | done | 2026-12-28T02:40:08Z | 2026-12-28T02:49:47Z | 2026-12-28T02:49:47Z |
| T-0001-05 | 本機、CI、獨立審查與交付 | AC-05 | done | 2026-12-28T02:40:08Z | 2026-12-28T02:49:47Z | 2026-12-28T02:49:47Z |

runtime commit `3431bd90db4255862a643d69ea7964b6c8e24093`；12個情境、5個 tests、本機 gates 通過，獨立 reviewer ACCEPT。[PR1354](https://github.com/fallrising/newclear/pull/1354) 的4項 CI success；已於2026-12-28T02:49:47Z正常合併，merge commit `be3da235987d2660aea97df89a16b6ed92a9c65c`。
遠端 main 與最終候選 `ba3872d9bb52764cd079e966e5ff09c8dcc284ae` 的 tree 相同
（`91509702e8e718f9ad527feb577991f0c6fc6162`），已 fetch／回讀核對。
最終候選四項 CI success：
[lab](https://github.com/fallrising/newclear/actions/runs/52212220258)、
[project](https://github.com/fallrising/newclear/actions/runs/52212220247)、
[llms](https://github.com/fallrising/newclear/actions/runs/52212220314)、
[workflow](https://github.com/fallrising/newclear/actions/runs/52212220267)。
本次只補任務板結案，未改 runtime、source pin、驗收、預算、release 或部署狀態；無需 owner 操作。
