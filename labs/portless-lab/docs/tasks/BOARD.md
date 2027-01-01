# Portless lab 任務板

## T-0001 — Portless 本地開發服務實驗

- 輸入：owner 直接要求在 newclear 新增 Portless lab。
- 負責：主導 agent 整合；runtime worker 使用獨立 branch/worktree；獨立 reviewer 唯讀審查。
- 範圍：[SDD](../../SDD.md)、[SUCCESS](../../SUCCESS.md)。首次交付為 Draft PR；2027-01-01 owner 已明確授權合併，主導接續整合與交付。
- newclear 基準：`6a4934d261570ccf52f9047fc4be1837946752d5`；根 README、AGENTS、docs/project-success.md、docs/specs/monorepo-ci.md、docs/portfolio-doc-tiers.md、docs/taxonomy.md 已讀。
- 共用規範：desk `09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 docs/delivery-and-handoff.md、docs/governance-contract.md 已讀；當次明確 Draft-only 邊界優先。
- 上游研究：vercel-labs/portless main `80a0c5bdd10be36e8b3b2a85d83a43f4a736733a`。實跑另鎖 npm 發布版本，不假定 main 等同發布版。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 主導：來源鎖定、啟動入口與契約；已驗，主導整合 main 並交付合併 | AC-01 | in_progress | 2026-12-28T17:27:13Z | — | 2027-01-01T05:14:13Z |
| T-0001-02 | runtime worker：真代理路由與換 port 驗收；已驗，主導整合 main 並交付合併 | AC-02 | in_progress | 2026-12-28T17:27:13Z | — | 2027-01-01T05:14:13Z |
| T-0001-03 | runtime worker：真 linked worktree 名稱驗收；已驗，主導整合 main 並交付合併 | AC-03 | in_progress | 2026-12-28T17:27:13Z | — | 2027-01-01T05:14:13Z |
| T-0001-04 | runtime worker：生命週期與失敗清理；已驗，主導整合 main 並交付合併 | AC-04 | in_progress | 2026-12-28T17:27:13Z | — | 2027-01-01T05:14:13Z |
| T-0001-05 | 主導：文件／索引、CI、獨立審查與 Draft PR；已驗，主導整合 main 並交付合併 | AC-05 | in_progress | 2026-12-28T17:27:13Z | — | 2027-01-01T05:14:13Z |

合併前保持 `in_progress`；若停在等待 owner，任務欄明示。合併後依根規範另補 `done`／`end`。

## 2026-12-29 首次交付紀錄

真 Portless 的7項測試、README demo／curl、本地67項契約與52個workflow檢查通過；獨立審查 ACCEPT。
強制停止後無法確認後代的情況已改為 sticky failure 並保留workspace；詳見[驗收紀錄](../evidence/2026-12-29.md)。
[PR1363](https://github.com/fallrising/newclear/pull/1363) 首次交付的4項遠端 CI 通過。2027-01-01 owner 已授權合併；目前由主導處理 main 整合、必要覆驗與正常合併。合併前不填 done／end；usable tag／release／deploy 不在本輪授權。

## 2027-01-01 合併接續

- 承接：主導延續 T-0001，依 owner「合併PR」指示處理既有 PR1363，沒有擴張實驗範圍。
- 整合基準：newclear `6bdc7970125418a865e832d0520858a002325ea9`；重新讀取根 README、AGENTS、project-success，以及本 lab 的 README／AGENTS／SUCCESS／SDD。
- 共用規範：重新核對 desk `09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 delivery-and-handoff／governance-contract。
- 本次只解決共享導航衝突並更新驗收／交付現況；程式、測試、依賴與 Portless workflow 保持原已驗證版本。
- 下一步：必要檢查與審查通過後合併 PR1363，再以只改本任務板的 PR 記錄真實合併時間與 done。
- 同輪 main 又前進至 `2035674a263ac2358b47fbd113f56c8be9676684`；接續整合 Gemini DemoLab 已合併內容，僅 monorepo-ci 新增章節衝突，兩段完整保留。
