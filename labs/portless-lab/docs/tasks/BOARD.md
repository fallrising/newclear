# Portless lab 任務板

## T-0001 — Portless 本地開發服務實驗

- 輸入：owner 直接要求在 newclear 新增 Portless lab。
- 負責：主導 agent 整合；runtime worker 使用獨立 branch/worktree；獨立 reviewer 唯讀審查。
- 範圍：[SDD](../../SDD.md)、[SUCCESS](../../SUCCESS.md)。首次交付為 Draft PR；2027-01-01 owner 已明確授權合併，M1 已完成正常合併，實際紀錄見下方。
- newclear 基準：`6a4934d261570ccf52f9047fc4be1837946752d5`；根 README、AGENTS、docs/project-success.md、docs/specs/monorepo-ci.md、docs/portfolio-doc-tiers.md、docs/taxonomy.md 已讀。
- 共用規範：desk `09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 docs/delivery-and-handoff.md、docs/governance-contract.md 已讀；首次交付遵守當時的 Draft-only 邊界；2027-01-01 合併授權另記於下方。
- 上游研究：vercel-labs/portless main `80a0c5bdd10be36e8b3b2a85d83a43f4a736733a`。實跑另鎖 npm 發布版本，不假定 main 等同發布版。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001-01 | 主導：來源鎖定、啟動入口與契約；已驗收並合併 | AC-01 | done | 2026-12-28T17:27:13Z | 2027-01-01T05:16:38Z | 2027-01-01T05:17:34Z |
| T-0001-02 | runtime worker：真代理路由與換 port 驗收；已驗收並合併 | AC-02 | done | 2026-12-28T17:27:13Z | 2027-01-01T05:16:38Z | 2027-01-01T05:17:34Z |
| T-0001-03 | runtime worker：真 linked worktree 名稱驗收；已驗收並合併 | AC-03 | done | 2026-12-28T17:27:13Z | 2027-01-01T05:16:38Z | 2027-01-01T05:17:34Z |
| T-0001-04 | runtime worker：生命週期與失敗清理；已驗收並合併 | AC-04 | done | 2026-12-28T17:27:13Z | 2027-01-01T05:16:38Z | 2027-01-01T05:17:34Z |
| T-0001-05 | 主導：文件／索引、CI、獨立審查與 Draft PR；已驗收並合併 | AC-05 | done | 2026-12-28T17:27:13Z | 2027-01-01T05:16:38Z | 2027-01-01T05:17:34Z |

五列 done／end 依 PR1363 的真實 merged_at 填寫；原始 start 保留。本次依根規範以只改本任務板的 PR 收尾。

## 2026-12-29 首次交付紀錄

真 Portless 的7項測試、README demo／curl、本地67項契約與52個workflow檢查通過；獨立審查 ACCEPT。
強制停止後無法確認後代的情況已改為 sticky failure 並保留workspace；詳見[驗收紀錄](../evidence/2026-12-29.md)。
[PR1363](https://github.com/fallrising/newclear/pull/1363) 首次交付的4項遠端 CI 通過。2027-01-01 owner 已授權合併，後續整合、覆驗與合併均已完成；usable tag／release／deploy 不在本輪授權。

## 2027-01-01 合併接續

- 承接：主導延續 T-0001，依 owner「合併PR」指示處理既有 PR1363，沒有擴張實驗範圍。
- 整合基準：newclear `6bdc7970125418a865e832d0520858a002325ea9`；重新讀取根 README、AGENTS、project-success，以及本 lab 的 README／AGENTS／SUCCESS／SDD。
- 共用規範：重新核對 desk `09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 delivery-and-handoff／governance-contract。
- 本次只解決共享導航衝突並更新驗收／交付現況；程式、測試、依賴與 Portless workflow 保持原已驗證版本。
- 交付：必要檢查與審查已通過，PR1363 已合併；此 BOARD-only 收尾記錄實際合併時間與 done。
- 同輪 main 又前進至 `2035674a263ac2358b47fbd113f56c8be9676684`；接續整合 Gemini DemoLab 已合併內容，僅 monorepo-ci 新增章節衝突，兩段完整保留。

## 合併與結案

- 功能 PR：[PR1363](https://github.com/fallrising/newclear/pull/1363)，GitHub 回讀確認 merged。
- 合併 commit：[`150a48ee1cdc18590b4cc6dcaa469411f619450d`](https://github.com/fallrising/newclear/commit/150a48ee1cdc18590b4cc6dcaa469411f619450d)。
- 實際 merged_at：`2027-01-01T05:16:38Z`（UTC）；上方五列 end 與此一致。
- 合併候選 `3210b0435e0745a0b6d62062fd591484a48fede4` 的四項 CI 全部 PASS：[Portless](https://github.com/fallrising/newclear/actions/runs/53093213656)、[契約](https://github.com/fallrising/newclear/actions/runs/53093213673)、[llms](https://github.com/fallrising/newclear/actions/runs/53093213644)、[workflow](https://github.com/fallrising/newclear/actions/runs/53093213811)；獨立整合複審 ACCEPT。
- 合併後逐一回讀16個 Lab／workflow 檔案，與已驗證候選一致。本收尾只改此任務板，不改程式、契約、索引或驗收範圍。
- T-0001 已結案，沒有待 owner 操作；後續能力擴充另立里程碑，未建立 usable tag、release 或 deploy。
