# Middleware Observatory 任務板

## T-1362：中間件互動實驗室

來源：[issue #1362](https://github.com/fallrising/newclear/issues/1362)，Owner 直接指示。主導：Codex。範圍與 AC：[SDD](../../SDD.md)、[SUCCESS](../../SUCCESS.md)。初次交付停於 Draft PR；Owner 於 2027-01-01 明確指示「合併PR」，本次已完成 PR #1364 的整合、檢查與合併。deploy／release 不在本次範圍。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1362-01 | 共用介面與桌面／手機操作 | AC-01 | done | 2026-12-28T17:32:04Z | 2027-01-01T05:03:38Z | 2027-01-01T05:03:59Z |
| T-1362-02 | Kafka 模型與情境 | AC-02 | done | 2026-12-28T17:32:04Z | 2027-01-01T05:03:38Z | 2027-01-01T05:03:59Z |
| T-1362-03 | Redis 模型與情境 | AC-03 | done | 2026-12-28T17:32:04Z | 2027-01-01T05:03:38Z | 2027-01-01T05:03:59Z |
| T-1362-04 | MySQL 模型與情境 | AC-04 | done | 2026-12-28T17:32:04Z | 2027-01-01T05:03:38Z | 2027-01-01T05:03:59Z |
| T-1362-05 | 重播與事件證據 | AC-05 | done | 2026-12-28T17:32:04Z | 2027-01-01T05:03:38Z | 2027-01-01T05:03:59Z |
| T-1362-06 | 擴充契約、來源與路線 | AC-06 | done | 2026-12-28T17:32:04Z | 2027-01-01T05:03:38Z | 2027-01-01T05:03:59Z |
| T-1362-07 | 整合、索引、CI、獨立審查與交付 | AC-07 | done | 2026-12-28T17:32:04Z | 2027-01-01T05:03:38Z | 2027-01-01T05:03:59Z |

## 已讀依據

- `fallrising/newclear` @ `6a4934d261570ccf52f9047fc4be1837946752d5`：根 AGENTS、README、docs/project-success.md、docs/portfolio-doc-tiers.md、docs/specs/llms-txt.md、docs/specs/monorepo-ci.md、docs/taxonomy.md。
- `fallrising/desk` @ `09aa008a66383c0326f08f9b1cc699e4b07afcf7`：docs/governance-contract.md、docs/delivery-and-handoff.md。此為初次交付時的 Draft-only 界線；本次合併依 Owner 新指示執行。
- 合併整合基準 `fallrising/newclear` @ `13144e3cef5661cbb6fc8b37ea7d048832eb2718`：回讀根 AGENTS、README 與當前 main，保留已合併的 Zeabur Lab 索引；元件 AGENTS、README、SDD、模型契約與 SUCCESS 以 `8351dbec015672183baef2de25a116303ac2f46a` 回讀。
- 最新整合基準 `28266fad78999ad50e65271fcd0dbfc9bcbabbfb` 僅追加 Zeabur Lab 的任務板收尾；完整保留其檔案內容，不變更該 Lab。
- 適用 ancestor 僅根 AGENTS；labs 及共用索引路徑無其他 ancestor AGENTS。

## 狀態

三模型、六情境、共用介面及根 CI 已實作。本地 64 tests、442 probes、六情境／三尺寸 Chromium、根索引與 actionlint 通過；獨立審查與獨立瀏覽器重跑亦通過。本地審查 candidate：`228a77bf72dacf40bb8c162b7b7319266a46ca12`。App 公開實作 commit：`08716fc68fa342ca6cab1fb34300a93022c5007f`；Git tree 與已驗證本地交付完整一致，映射見 verification。驗收細節見 [verification](../verification.md)。

交付：[PR #1364](https://github.com/fallrising/newclear/pull/1364) 已合併，對應 issue #1362 已關閉。後續增加中間件先依 [ROADMAP](../../ROADMAP.md) 選題與 [模型契約](../model-contract.md) 寫語義範圍。

## 合併收尾

- GitHub 回讀：PR #1364 `merged=true`、`state=closed`；合併時間 `2027-01-01T05:03:38Z`，merge commit [`12374fc3310d4d0e2937008c1296314d61e8438c`](https://github.com/fallrising/newclear/commit/12374fc3310d4d0e2937008c1296314d61e8438c)。七列 `end` 均使用此真實合併時間。
- 合併前 head：`41625da3b492b21915b6b9747d082a3b0c038e7d`。整合最新 main `28266fad78999ad50e65271fcd0dbfc9bcbabbfb`，完整保留 Zeabur Lab 與收尾任務板；根索引中的兩個 Lab 均保留，PROJECTS 由既有生成器重建。
- 本地整合驗證：完整 checkout 的 `npm test` 64/64、`npm run check` 442 probes、`npm run build` 通過；根 `python3 scripts/check_indexes.py` 68 project contracts／10 llms 通過，`git diff --cached --check` 通過。
- 獨立整合審查：相對最新 main 仍為原 36 個必要檔案；Zeabur 全部 19 檔與 main 的 mode/blob 一致；Middleware 模型、UI、測試及 workflow 未改。遠端 head 與實際 merge commit 的 tree 均為 `534414a8abacc70710fbb8c97abc8cd18cf906e5`，等於已驗證及獨立審查的本地 candidate tree。
- 該 head 的四項 GitHub CI 均成功：[Middleware observatory](https://github.com/fallrising/newclear/actions/runs/53091914343)、[Project success contracts](https://github.com/fallrising/newclear/actions/runs/53091914274)、[llms.txt CI](https://github.com/fallrising/newclear/actions/runs/53091914269)、[Workflow static validation](https://github.com/fallrising/newclear/actions/runs/53091914265)。瀏覽器情境由本次元件 CI 重新驗證。
- 收尾依據：根 AGENTS @ `12374fc3310d4d0e2937008c1296314d61e8438c` 的結束條件；本次後續 PR 只修改本任務板，將已合併里程碑記為 done。SUCCESS 的完整主線／release 狀態另循原驗收契約，不因本次合併建立 usable tag。
