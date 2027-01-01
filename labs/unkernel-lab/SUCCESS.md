---
project: labs/unkernel-lab
purpose: 驗證離線 Linux 執行、候選隔離與過期任務拒收
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-01
source_commit: 28266fad78999ad50e65271fcd0dbfc9bcbabbfb
---

# unkernel 實驗驗收

## 主線與範圍

M0 交付設計。主線為在單機以真實 guest 重跑合成工作、故障與交接，量測後決定是否採用。外部 Agent、正式調度器接線、部署及多租戶保證均在範圍外。source_commit 指本倉設計基準。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定來源，When 追蹤一次工具執行，Then 能辨別權限、資料與結果歸屬 | passed | [SDD 第 1–2 節](SDD.md)，文件核對 |
| AC-02 | Given 同一輸入，When 設計故障與對照，Then 有可判讀的預期值及採用條件 | passed | [SDD 第 3–5 節](SDD.md)，文件核對 |
| AC-11 | Given 合成資料，When 執行正負例，Then 僅正確候選可送審且可回讀 | pending | E1–E2 未跑 |
| AC-12 | Given 兩個 guest，When 越界、取消或超限，Then 互不污染且有停止證據 | pending | E3–E4 未跑 |
| AC-13 | Given 快照與過期租約，When 恢復舊任務，Then 僅新世代可登記 | pending | E5–E6 未跑 |
| AC-14 | Given 固定環境，When 比較冷啟與恢復，Then 有可重跑資料與採用決定 | pending | 尚無樣本 |

## 啟動與驗證

從 [README](README.md) 進入 [SDD](SDD.md)。文件檢查在完整倉庫根執行 `python3 scripts/check_indexes.py` 和 `git diff --cached --check`。

## 現況與缺口

尚缺 runner、固定產物、fixtures、真實故障收據和量測報告。後續按 E1 至 E6 補證據。

## 可用版本

尚無可執行版本，usable_tag: none。
