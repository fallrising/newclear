# OpenShell lab 任務板

## T-0001 — owner 直接指示：將 OpenShell 加入 newclear lab

主導：Codex。範圍：[SDD](../../SDD.md) M1；monorepo 基準
`0b29407c4b12bcc50cb020b83aa6c0359de606d8`。採用根 AGENTS、project-success
與[共用交付規則](https://github.com/fallrising/desk/blob/main/docs/delivery-and-handoff.md)。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 固定 artifact、來源與授權 | AC-01 | done | 2026-12-28T03:37:00Z | 2026-12-28T03:48:51Z | 2026-12-28T03:48:51Z |
| T-0001-02 | 真 CLI lint 有效政策 | AC-02 | done | 2026-12-28T03:37:00Z | 2026-12-28T03:48:51Z | 2026-12-28T03:48:51Z |
| T-0001-03 | 真 CLI lint 無效政策 | AC-03 | done | 2026-12-28T03:37:00Z | 2026-12-28T03:48:51Z | 2026-12-28T03:48:51Z |
| T-0001-04 | 重現、隔離與清理 | AC-04 | done | 2026-12-28T03:37:00Z | 2026-12-28T03:48:51Z | 2026-12-28T03:48:51Z |
| T-0001-05 | 本機、CI、獨立審查與交付 | AC-05 | done | 2026-12-28T03:37:00Z | 2026-12-28T03:48:51Z | 2026-12-28T03:48:51Z |

runtime／fixture commit `b26656e09776421433bd9a1bf7d552ababe30ca4`：10 cases／21真CLI呼叫、7個 tests、本機 gates、獨立 ACCEPT 已有；[PR1356](https://github.com/fallrising/newclear/pull/1356) 的4項遠端 CI success；已於2026-12-28T03:48:51Z正常合併，merge commit `59dea259c8d9bd764a3ac4259a61468748939269`。
遠端 main 與最終候選 `9353ef481af6db8dab20e86d7230ef7c76176c5f` 的 tree 相同
（`8a86afb3685a57a4450c81b85a450fd778e698c6`），已 fetch／回讀核對。
最終候選四項 CI success：
[lab](https://github.com/fallrising/newclear/actions/runs/52219442689)、
[project](https://github.com/fallrising/newclear/actions/runs/52219442697)、
[llms](https://github.com/fallrising/newclear/actions/runs/52219442696)、
[workflow](https://github.com/fallrising/newclear/actions/runs/52219442685)。
本次只補任務板結案，不改 runtime、fixtures、來源、驗收或部署狀態；無需 owner 操作。
