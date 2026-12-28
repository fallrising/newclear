---
project: labs/openshell-lab
purpose: 固定官方 OpenShell CLI 的離線政策 lint 正負例與可重現性實驗
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-28
source_commit: 0b29407c4b12bcc50cb020b83aa6c0359de606d8
---

# OpenShell lab 成功契約

## 主線與範圍

[SDD](SDD.md) 定義 M1：準備固定官方 CLI，對合成政策執行真正 `policy lint`，保存結果。
不是 gateway／sandbox／agent 或 OS 強制隔離驗收。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定 release，When prepare／run，Then 驗證 artifact、授權且污染拒跑。 | pending | 預定 lock、prepare 與負例。 |
| AC-02 | Given 合成有效政策，When 真 lint，Then default 與不可達 gateway 入口都成功。 | pending | 預定正例。 |
| AC-03 | Given 明確無效政策，When 真 lint，Then 非零且有相應診斷。 | pending | 預定負例。 |
| AC-04 | Given 隔離的 fixture／HOME，When 重跑／失敗，Then 可重現、拒跑與清理可核對。 | pending | 預定本機回歸。 |
| AC-05 | Given checkout，When 本機／CI／審查／PR，Then 有真實結果、來源及限制。 | pending | 交付 gates 待跑。 |

## 現況與缺口

實作前契約。完整 runtime、kernel isolation、network enforcement、credential 注入、
provider／image／driver 檢查、prover、agent／模型及跨平台均未驗。

## 啟動與驗證

見 [README](README.md)；預定 `make prepare`、`make run`、`make check`。
Linux x86_64、Python3.12；只有 prepare 需要網路，不需要 Rust 或 Docker。

## 可用版本

`usable_tag: none`。不全域安裝、部署或發布。
`source_commit` 是建立 lab 的 monorepo 基準；官方 CLI 另由 release／commit／artifact lock 固定。
