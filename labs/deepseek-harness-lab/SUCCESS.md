---
project: labs/deepseek-harness-lab
purpose: 固定 DeepSeek Harness 原碼的工作結算、輸出保留與本機 atomic storage 離線實驗
kind: lab
mainline: complete
usable_tag: none
reviewed: 2026-12-28
source_commit: 3431bd90db4255862a643d69ea7964b6c8e24093
---

# DeepSeek Harness lab 成功契約

## 主線與範圍

[SDD](SDD.md) 定義 M1：固定來源、三個真正上游模組、合成輸入、可重跑的本機實驗。
不是完整 dsh 安裝、插件組合、真 agent／模型或跨機 checkpoint 驗收。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定來源，When 啟動，Then 核對 bytes／MIT 且污染拒跑。 | passed | [lock](upstream.lock.json)、[來源與回歸](docs/evidence/README.md)。 |
| AC-02 | Given 合成 log，When work fold，Then consumed／dropped 與增量 replay 一致。 | passed | [報告](docs/evidence/report.json) 的7個 work scenarios。 |
| AC-03 | Given 合成 output，When bounded ring 讀寫，Then UTF-8／offset／loss／resume 可核對。 | passed | [報告](docs/evidence/report.json) 的3個 output scenarios。 |
| AC-04 | Given 新 temporary directory，When atomic write／replace／reopen／failure，Then 完整資料與清理可核對。 | passed | [報告](docs/evidence/report.json) 的2個真 filesystem scenarios。 |
| AC-05 | Given checkout，When 執行本機／CI／審查／PR，Then 保存實際結果與限制。 | passed | [本機 gates／4項遠端 CI](docs/evidence/README.md)、[獨立 ACCEPT](docs/evidence/review.md)；[PR1354](https://github.com/fallrising/newclear/pull/1354)。 |

## 現況與缺口

已執行12個原碼情境、5個回歸，根索引及49個 workflow lint 通過。獨立審查 ACCEPT；M1 有界實驗完成，4項遠端 CI 通過，最終文件候選與正常合併仍按交付流程執行。
完整 Cordis plugin runtime、CLI／UI、Session provider、LLM、
工具執行、sandbox、真實任務與斷電／跨機恢復均不在本輪範圍。

## 啟動與驗證

見 [README](README.md)；`make run`、`make check`。Node24.22.3，不需 npm/pnpm 或模型帳號。

## 可用版本

`usable_tag: none`；不發布或部署。
`source_commit` 是已驗證的 runtime 實作 commit；其後僅補文件／證據，上游完整 pin 另記 lock。
