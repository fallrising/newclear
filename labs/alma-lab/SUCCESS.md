---
project: labs/alma-lab
purpose: 固定 Alma 原碼的 headless CLI、subagent budget 與訊息狀態合併離線實驗
kind: lab
mainline: complete
usable_tag: none
reviewed: 2026-12-28
source_commit: e37f17056a33576cdb174beaa0628903be3c7a41
---

# Alma lab 成功契約

## 主線與範圍

[SDD](SDD.md) 定義 M1：來源與授權、三個真正上游模組、合成輸入、可重現離線結果。
不是完整 Alma App、headless server 或真模型整合驗收。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定上游，When 驗證來源，Then bytes 與授權一致且污染拒跑。 | passed | [lock](upstream.lock.json)、[實跑與負例](docs/evidence/README.md)。 |
| AC-02 | Given 合成參數，When 跑上游 CLI parser，Then 預設、覆蓋與錯誤符合觀察。 | passed | [機器報告](docs/evidence/report.json) 的3個 CLI scenarios。 |
| AC-03 | Given 合成訊息時序，When 跑上游 ledger，Then snapshot/cache/optimistic/delete 合併成立。 | passed | [機器報告](docs/evidence/report.json) 的7個 ledger scenarios。 |
| AC-04 | Given subagent 步數或空回覆，When 跑上游 helpers，Then 保留報告並明示未完成。 | passed | [機器報告](docs/evidence/report.json) 的2個 subagent scenarios。 |
| AC-05 | Given 完整 checkout，When 執行 checks、CI、審查與 PR，Then 保存逐項證據與限制。 | passed | [本機 gates／獨立 ACCEPT／4項遠端 CI](docs/evidence/README.md)；[PR1352](https://github.com/fallrising/newclear/pull/1352)。 |

## 現況與缺口

已實作並執行12個真上游情境，3個 lab tests、本機索引與48個 workflow lint 通過，獨立審查 ACCEPT。
M1 有界實驗完成，4項遠端 CI 通過；正常 PR 合併仍按交付流程執行。完整 App、server／SQLite、WebSocket、provider、外部 CLI、
GUI／手機與持久恢復均不在本輪驗收範圍，沒有驗證結果。

## 啟動與驗證

見 [README](README.md)。`make run`、`make check`；不需 npm/pnpm 或模型帳號。

## 可用版本

`usable_tag: none`；不發布、部署或改動現有平台。
`source_commit` 是已驗證的 runtime 實作 commit；其後只補證據／索引文件，上游 pin 另見 lock。
