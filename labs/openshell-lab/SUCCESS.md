---
project: labs/openshell-lab
purpose: 固定官方 OpenShell CLI 的離線政策 lint 正負例與可重現性實驗
kind: lab
mainline: complete
usable_tag: none
reviewed: 2026-12-28
source_commit: b26656e09776421433bd9a1bf7d552ababe30ca4
---

# OpenShell lab 成功契約

## 主線與範圍

[SDD](SDD.md) 定義 M1：準備固定官方 CLI，對合成政策執行真正 `policy lint`，保存結果。
不是 gateway／sandbox／agent 或 OS 強制隔離驗收。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定 release，When prepare／run，Then 驗證 artifact、授權且污染拒跑。 | passed | [lock](upstream.lock.json)、[實跑與回歸](docs/evidence/README.md)。 |
| AC-02 | Given 合成有效政策，When 真 lint，Then default 與不可達 gateway 入口都成功。 | passed | [報告](docs/evidence/report.json)：2個正例，default／不可達 gateway 一致。 |
| AC-03 | Given 明確無效政策，When 真 lint，Then 非零且有相應診斷。 | passed | [報告](docs/evidence/report.json)：8個負例，真 CLI 非零且診斷匹配。 |
| AC-04 | Given 隔離的 fixture／HOME，When 重跑／失敗，Then 可重現、拒跑與清理可核對。 | passed | [7個回歸與獨立審查](docs/evidence/README.md)。 |
| AC-05 | Given checkout，When 本機／CI／審查／PR，Then 有真實結果、來源及限制。 | passed | [本機 gates／4項遠端 CI](docs/evidence/README.md)、[獨立 ACCEPT](docs/evidence/review.md)；[PR1356](https://github.com/fallrising/newclear/pull/1356)。 |

## 現況與缺口

真官方 prepare 與離線 archive 準備通過，10 cases／21 CLI 呼叫、7個回歸、根索引及50個 workflow lint 通過。
獨立審查 ACCEPT；M1 有界實驗完成，4項遠端 CI 通過。最終文件候選與正常合併仍按交付流程執行。完整 runtime、kernel isolation、network enforcement、credential 注入、
provider／image／driver 檢查、prover、agent／模型及跨平台均未驗。

## 啟動與驗證

見 [README](README.md)；`make prepare`、`make run`、`make check`。
Linux x86_64、Python3.12；只有 prepare 需要網路，不需要 Rust 或 Docker。

## 可用版本

`usable_tag: none`。不全域安裝、部署或發布。
`source_commit` 是已驗證的 runtime／fixture commit；其後只補文件／證據。官方 CLI 另由 release／commit／artifact lock 固定。
