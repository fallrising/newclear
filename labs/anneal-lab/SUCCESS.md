---
project: labs/anneal-lab
purpose: 評估 Anneal 能否在 Rust 配額決策重構時驗證行為契約並識別錯誤
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-01
source_commit: 6a4934d261570ccf52f9047fc4be1837946752d5
---

# Anneal Lab 成功契約

## 主線與範圍

從一個獨立純函式衡量正確性證據與維護成本。非目標包括整個服務的安全證明、資料庫交易與部署。本次只交付 AC-01、AC-02。

## 驗收條件

| AC ID | Given／When／Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 配額需求，When 讀計劃，Then 可獨立判定等號、超額與溢位，並辨別證明失敗與工具錯誤 | pending | [技術計劃](SDD.md) |
| AC-02 | Given 新 lab，When 從根目錄進入並檢查索引，Then 可找到計劃、限制及任務 | pending | [入口](README.md)、[任務板](docs/tasks/BOARD.md) 及 PR 檢查 |
| AC-03 | Given 固定環境，When 改壞再還原 zero，Then 通過、預期失敗、再通過 | pending | 未安裝 |
| AC-04 | Given 同一規格，When 驗證正例與兩個錯版，Then 正例有完整證據，兩錯版各有可重現反例及相符的驗證拒絕 | pending | 未寫 proof |
| AC-05 | Given 等價重構，When 乾淨重跑，Then 同一契約通過並留下成本及採用決定 | pending | 未量測 |

## 現況與缺口

僅有設計。實作、真實驗證及第二次重跑均未開始。

## 啟動與驗證

根目錄執行 `python3 scripts/check_indexes.py`。後續實驗順序見 [SDD](SDD.md)。

## 可用版本

無。尚無可執行版本或驗證收據。
