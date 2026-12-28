# CyDrive lab 任務板

## T-0001 — owner 直接指示：在 newclear 開 lab 試用 CyDrive

範圍：[SDD](../../SDD.md)。基準 `ae4da61064fb7faa35e2d2df931a45f6616b5c3f`；
上游 `1f6169f9cb274c7f51a483d983c656e2498db2b4`。遵循根 AGENTS 與共用交付政策。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 固定來源、依賴與授權 | AC-01 | done | 2026-12-28T13:35:27Z | 2026-12-28T13:44:34Z | 2026-12-28T13:44:34Z |
| T-0001-02 | Web UI／WebDAV 真 HTTP | AC-02 | done | 2026-12-28T13:35:27Z | 2026-12-28T13:44:34Z | 2026-12-28T13:44:34Z |
| T-0001-03 | 合成失敗行為觀測 | AC-03 | done | 2026-12-28T13:35:27Z | 2026-12-28T13:44:34Z | 2026-12-28T13:44:34Z |
| T-0001-04 | local-only demo | AC-04 | done | 2026-12-28T13:35:27Z | 2026-12-28T13:44:34Z | 2026-12-28T13:44:34Z |
| T-0001-05 | 本機、CI、審查與交付 | AC-05 | done | 2026-12-28T13:35:27Z | 2026-12-28T13:44:34Z | 2026-12-28T13:44:34Z |

本機1個guard、11個上游tests、9個probes及Chromium操作通過；獨立審查修正後ACCEPT。
[PR1358](https://github.com/fallrising/newclear/pull/1358)四項CI success；已正常合併並回讀；本輪未連真Telegram、不發布tag。

PR1358於2026-12-28T13:44:34Z正常合併，merge commit `21f5b964365b5e7f941c59f52a299e5c2559511d`。
遠端main與最終候選`a2daa6067d9e6fef6b627f4cfd63e317d77d9818`的tree均為
`575cb97a0b8455ee0fe82f3f9ce27e5a71b95679`；已fetch及逐檔diff核對lab一致。
最終候選四項CI success：
[lab](https://github.com/fallrising/newclear/actions/runs/52307525288)、
[project](https://github.com/fallrising/newclear/actions/runs/52307525259)、
[llms](https://github.com/fallrising/newclear/actions/runs/52307525330)、
[workflow](https://github.com/fallrising/newclear/actions/runs/52307525325)。

本次只補任務板結案；不改runtime、來源、AC、實跑結論或部署狀態。
本機試用里程碑無需owner操作。真Telegram仍需專用測試bot憑證才能另行驗證；本版不推薦作唯一備份。
