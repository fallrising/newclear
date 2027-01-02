---
project: labs/codex-linux-worker-lab
purpose: 驗證 Linux Codex Worker 的 Remote SSH 與 headless 配對流程
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-02
source_commit: 4604aacd8aff23b4b499cd4cb200ac8a4ca1687f
---

# 主線目標

## 主線與範圍

可重現地使用官方 App 操作隔離的 Linux 專案，另驗證直接配對是否可行。M1 固化文件與離線工具，M2/M3 真實宿主待驗；不部署、不修改私人基礎設施、不取用私人憑證。

## 驗收條件

| ID | 情境 | 狀態 | 證據 |
| --- | --- | --- | --- |
| AC-01 | Given 官方文件，When 選擇 Linux 執行模式，Then 分清 SSH 基線、實驗配對、信任邊界及回滾 | passed | [來源與方案](SDD.md)、[runbook](docs/runbook.md) |
| AC-02 | Given 合成 CLI 與系統狀態，When 執行預檢，Then 判斷必備條件、選配功能及錯誤且不輸出秘密 | passed | Python 3.12.16；[8 項離線正負例](test_preflight.py) 全通過 |
| AC-03 | Given 隔離 Linux 與桌面 App，When 建立遠端專案並以手機控制，Then 驗證遠端讀寫、Git、測試及重連 | pending | 需真實主機及 App |
| AC-04 | Given 支援 remote-control 的 CLI，When 配對並停啟 daemon，Then 記錄是否能無桌面連線、重連及停止 | pending | 需真實帳號與客戶端，失敗保留證據 |

## 啟動與驗證

見 [README](README.md)。本輪 Python 3.12.16 執行 python3 -m unittest -v，8/8 通過；測試使用合成 CLI 與 OS 邊界，不登入、不連私人主機或呼叫模型。

## 現況與缺口

M2/M3 待取得明確的真實測試環境與操作授權；CLI feature help 及離線測試不是 Remote Control 支援證明。Handoff 為後續選配觀察。

## 可用版本

無；不得建立 usable tag。
