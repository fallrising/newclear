# Middleware Observatory 任務板

## T-1362：中間件互動實驗室

來源：[issue #1362](https://github.com/fallrising/newclear/issues/1362)，Owner 直接指示。主導：Codex。範圍與 AC：[SDD](../../SDD.md)、[SUCCESS](../../SUCCESS.md)。初次交付停於 Draft PR；Owner 於 2027-01-01 明確指示「合併PR」，本次依此進行 PR #1364 的整合、檢查與合併。deploy／release 不在本次範圍。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1362-01 | 共用介面與桌面／手機操作（待合併驗證） | AC-01 | in_progress | 2026-12-28T17:32:04Z | — | 2027-01-01T05:01:52Z |
| T-1362-02 | Kafka 模型與情境（待合併驗證） | AC-02 | in_progress | 2026-12-28T17:32:04Z | — | 2027-01-01T05:01:52Z |
| T-1362-03 | Redis 模型與情境（待合併驗證） | AC-03 | in_progress | 2026-12-28T17:32:04Z | — | 2027-01-01T05:01:52Z |
| T-1362-04 | MySQL 模型與情境（待合併驗證） | AC-04 | in_progress | 2026-12-28T17:32:04Z | — | 2027-01-01T05:01:52Z |
| T-1362-05 | 重播與事件證據（待合併驗證） | AC-05 | in_progress | 2026-12-28T17:32:04Z | — | 2027-01-01T05:01:52Z |
| T-1362-06 | 擴充契約、來源與路線（待合併驗證） | AC-06 | in_progress | 2026-12-28T17:32:04Z | — | 2027-01-01T05:01:52Z |
| T-1362-07 | 整合、索引、CI、獨立審查與交付（待合併驗證） | AC-07 | in_progress | 2026-12-28T17:32:04Z | — | 2027-01-01T05:01:52Z |

## 已讀依據

- `fallrising/newclear` @ `6a4934d261570ccf52f9047fc4be1837946752d5`：根 AGENTS、README、docs/project-success.md、docs/portfolio-doc-tiers.md、docs/specs/llms-txt.md、docs/specs/monorepo-ci.md、docs/taxonomy.md。
- `fallrising/desk` @ `09aa008a66383c0326f08f9b1cc699e4b07afcf7`：docs/governance-contract.md、docs/delivery-and-handoff.md。此為初次交付時的 Draft-only 界線；本次合併依 Owner 新指示執行。
- 合併整合基準 `fallrising/newclear` @ `13144e3cef5661cbb6fc8b37ea7d048832eb2718`：回讀根 AGENTS、README 與當前 main，保留已合併的 Zeabur Lab 索引；元件 AGENTS、README、SDD、模型契約與 SUCCESS 以 `8351dbec015672183baef2de25a116303ac2f46a` 回讀。
- 最新整合基準 `28266fad78999ad50e65271fcd0dbfc9bcbabbfb` 僅追加 Zeabur Lab 的任務板收尾；完整保留其檔案內容，不變更該 Lab。
- 適用 ancestor 僅根 AGENTS；labs 及共用索引路徑無其他 ancestor AGENTS。

## 狀態

三模型、六情境、共用介面及根 CI 已實作。本地 64 tests、442 probes、六情境／三尺寸 Chromium、根索引與 actionlint 通過；獨立審查與獨立瀏覽器重跑亦通過。本地審查 candidate：`228a77bf72dacf40bb8c162b7b7319266a46ca12`。App 公開實作 commit：`08716fc68fa342ca6cab1fb34300a93022c5007f`；Git tree 與已驗證本地交付完整一致，映射見 verification。驗收細節見 [verification](../verification.md)。

交付：[PR #1364](https://github.com/fallrising/newclear/pull/1364)。遠端 tree、README、package 與 CI workflow 回讀一致；初次交付的四項 GitHub CI 已通過。本次已獲合併授權，整合最新 main 後重跑必要檢查。任務列在實際合併前保留 in_progress，合併後依根 AGENTS 以僅含任務板的收尾 PR 記錄真實 merge SHA 與時間。後續增加中間件先依 [ROADMAP](../../ROADMAP.md) 選題與 [模型契約](../model-contract.md) 寫語義範圍。
