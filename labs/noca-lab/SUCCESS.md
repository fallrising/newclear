---
project: labs/noca-lab
purpose: 固定 NOCA 的 Codex 整合研究與真 Lite CLI 本機協定實驗
kind: lab
mainline: complete
usable_tag: none
reviewed: 2027-01-01
source_commit: 2632698e3aee95e9482354682114f0028b314c0c
---

# NOCA lab 成功契約

## 主線與範圍

先讀 [SDD](SDD.md)。M1 只驗真 Lite CLI 與合成 controller 的本機協定，
不驗 Codex CLI harness、真桌面或模型品質。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定來源，When prepare/check，Then 可核對來源、依賴與授權。 | passed | [固定 lock](upstream.lock.json)、預設 cache prepare 通過；見 [evidence](docs/evidence/README.md)。 |
| AC-02 | Given 無模型 Lite CLI，When 合法 HTTPS 請求，Then 核對回覆與 SQLite。 | passed | [真 CLI 實跑](docs/evidence/report.json)、[獨立審查](docs/evidence/review.md)。 |
| AC-03 | Given 衝突與錯誤，When 真 CLI 執行，Then 核對拒絕及 HTTP error 邊界。 | passed | [真 CLI 實跑](docs/evidence/report.json)、[獨立審查](docs/evidence/review.md)。 |
| AC-04 | Given 暫存合成資料，When 終止重跑，Then 核對遮罩、持久性及清理。 | passed | [真 CLI 實跑](docs/evidence/report.json)、[獨立審查](docs/evidence/review.md)。 |
| AC-05 | Given 完整 checkout，When 檢查、審查與 CI，Then 經 PR 合併並回讀。 | passed | [本機、4項CI與獨立審查](docs/evidence/README.md)、[PR1383](https://github.com/fallrising/newclear/pull/1383)；正常合併與遠端讀回記於[任務板](docs/tasks/BOARD.md)。 |

## 現況與缺口

真 Lite CLI 的11個情境、21次子程序呼叫及3次合成 HTTPS 請求通過；兩個來源污染負例拒絕。
預設 cache prepare、根索引、workflow lint 與獨立審查通過；4項遠端 CI 已通過，M1 有界實驗完成；最終文件候選仍須通過必要CI並正常合併。
真 OpenShell／VM／desktop controller、Codex harness 與 Responses 模型端點整合均未驗。

## 啟動與驗證

在 lab 目錄執行 `make prepare`、`make check`、`make run`；需求與邊界見 [README](README.md)。

## 可用版本

`usable_tag: none`；本輪不發布。`source_commit` 記錄已實跑的 lab 程式與來源 lock；其後只補交付證據／整合 main。
