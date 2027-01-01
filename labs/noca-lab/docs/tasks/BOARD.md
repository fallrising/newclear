# NOCA lab 任務板

## T-0001 — owner 直接指示：NOCA 技術文檔與實驗

範圍見 [SDD](../../SDD.md)。Monorepo 開工基準
`05f6c30754f43ce3602622b41c74cdf4ac64bd8f`；上游
`NVIDIA/NOCA@3e901c089916543881f0ca2b10014e2e4ef0be1e`。
遵循根 AGENTS、project-success 與
[共用交付規則](https://github.com/fallrising/desk/blob/main/docs/delivery-and-handoff.md)。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 固定來源、依賴與授權 | AC-01 | done | 2027-01-01T05:29:50Z | 2027-01-01T05:44:53Z | 2027-01-01T05:45:47Z |
| T-0001-02 | 真 Lite CLI 本機 HTTPS 正例與持久記錄 | AC-02 | done | 2027-01-01T05:29:50Z | 2027-01-01T05:44:53Z | 2027-01-01T05:45:47Z |
| T-0001-03 | Session、路徑、HTTP 錯誤與 TLS 負例 | AC-03 | done | 2027-01-01T05:29:50Z | 2027-01-01T05:44:53Z | 2027-01-01T05:45:47Z |
| T-0001-04 | 遮罩、重跑與清理 | AC-04 | done | 2027-01-01T05:29:50Z | 2027-01-01T05:44:53Z | 2027-01-01T05:45:47Z |
| T-0001-05 | 技術文檔、索引、CI、審查、PR 與合併 | AC-05 | done | 2027-01-01T05:29:50Z | 2027-01-01T05:44:53Z | 2027-01-01T05:45:47Z |

[PR1383](https://github.com/fallrising/newclear/pull/1383) 已於
2027-01-01T05:44:53Z 正常合併，merge commit
`de8139b298eba9402e5ee00301c9d0a8747fe045`。
已實跑程式與來源 lock commit：`2632698e3aee95e9482354682114f0028b314c0c`；
最終候選：`84a5faf21a32100d92880fe6e89caa0a4132e0e1`。
四項候選 CI 均 success：
[NOCA lab](https://github.com/fallrising/newclear/actions/runs/53095998086)、
[project](https://github.com/fallrising/newclear/actions/runs/53095998116)、
[llms](https://github.com/fallrising/newclear/actions/runs/53095998143)、
[workflow](https://github.com/fallrising/newclear/actions/runs/53095998061)。

已 fetch 遠端 main，並核對 lab 全目錄與新增 workflow 相對最終候選無差異。
預設 prepare/check/run、11個情境、21次真CLI、3次合成HTTPS與2個來源污染負例、
本機索引／workflow lint及獨立ACCEPT詳見[evidence](../evidence/README.md)。
M1 有界實驗已交付；真 Codex／VM／桌面／模型與 OS 隔離仍未驗，沒有部署或發布。
本次只補任務板結案，不改程式、來源、驗收範圍或runtime宣告；無需 owner 操作。
