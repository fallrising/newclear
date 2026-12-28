# CyDrive lab 任務板

## T-0001 — owner 直接指示：在 newclear 開 lab 試用 CyDrive

範圍：[SDD](../../SDD.md)。基準 `ae4da61064fb7faa35e2d2df931a45f6616b5c3f`；
上游 `1f6169f9cb274c7f51a483d983c656e2498db2b4`。遵循根 AGENTS 與共用交付政策。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 固定來源、依賴與授權 | AC-01 | in_progress | 2026-12-28T13:35:27Z | | 2026-12-28T13:43:37Z |
| T-0001-02 | Web UI／WebDAV 真 HTTP | AC-02 | in_progress | 2026-12-28T13:35:27Z | | 2026-12-28T13:43:37Z |
| T-0001-03 | 合成失敗行為觀測 | AC-03 | in_progress | 2026-12-28T13:35:27Z | | 2026-12-28T13:43:37Z |
| T-0001-04 | local-only demo | AC-04 | in_progress | 2026-12-28T13:35:27Z | | 2026-12-28T13:43:37Z |
| T-0001-05 | 本機、CI、審查與交付 | AC-05 | in_progress | 2026-12-28T13:35:27Z | | 2026-12-28T13:43:37Z |

本機1個guard、11個上游tests、9個probes及Chromium操作通過；獨立審查修正後ACCEPT。
[PR1358](https://github.com/fallrising/newclear/pull/1358)四項CI success，最終文件候選與正常合併待回讀；本輪未連真Telegram、不發布tag。
