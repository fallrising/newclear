# OpenShell lab 任務板

## T-0001 — owner 直接指示：將 OpenShell 加入 newclear lab

主導：Codex。範圍：[SDD](../../SDD.md) M1；monorepo 基準
`0b29407c4b12bcc50cb020b83aa6c0359de606d8`。採用根 AGENTS、project-success
與[共用交付規則](https://github.com/fallrising/desk/blob/main/docs/delivery-and-handoff.md)。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 固定 artifact、來源與授權 | AC-01 | in_progress | 2026-12-28T03:37:00Z | | 2026-12-28T03:47:25Z |
| T-0001-02 | 真 CLI lint 有效政策 | AC-02 | in_progress | 2026-12-28T03:37:00Z | | 2026-12-28T03:47:25Z |
| T-0001-03 | 真 CLI lint 無效政策 | AC-03 | in_progress | 2026-12-28T03:37:00Z | | 2026-12-28T03:47:25Z |
| T-0001-04 | 重現、隔離與清理 | AC-04 | in_progress | 2026-12-28T03:37:00Z | | 2026-12-28T03:47:25Z |
| T-0001-05 | 本機、CI、獨立審查與交付 | AC-05 | in_progress | 2026-12-28T03:37:00Z | | 2026-12-28T03:47:25Z |

runtime／fixture commit `b26656e09776421433bd9a1bf7d552ababe30ca4`：10 cases／21真CLI呼叫、7個 tests、本機 gates、獨立 ACCEPT 已有；[PR1356](https://github.com/fallrising/newclear/pull/1356) 的4項遠端 CI success；合併前維持 in_progress，下一個 board-only PR 補實際 end。
