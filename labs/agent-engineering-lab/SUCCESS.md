---
project: labs/agent-engineering-lab
purpose: 比較同一份 repo 研究流程在 Claude Code、Codex、ChatGPT 的證據一致性
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-02
source_commit: a75ad16d319e7835bac474e477ff5a036c17874b
---

# 主線目標

## 主線與範圍

同一份公開材料交由三個宿主分別研究，獨立核對事實與證據。M1 交付離線測試與操作入口。非目標為安裝外掛、讀取憑證、執行受測專案或自動發 PR。

## 驗收條件

| ID | 情境 | 狀態 | 證據 |
| --- | --- | --- | --- |
| AC-01 | Given 共用規格，When 產生三種任務，Then 入口不同但材料與契約一致 | passed | [test_blind_prompts](test_lab.py) |
| AC-02 | Given 人工標註，When 核對正例，Then 退出 0 且顯示 1/1 | passed | [test_control](test_lab.py) |
| AC-03 | Given 假行號、版本或結論，When 混批核對，Then 非零退出並定位檔案及欄位 | passed | [test_mixed_batch、test_invalid_inputs](test_lab.py) |
| AC-04 | Given 同一份材料，When 三宿主分別執行，Then 記錄各版結果與通過率 | pending | 尚未在三個獨立宿主執行 |

## 啟動與驗證

2027-01-02 Python 3.12.16 離線測試 4/4 通過，人工正例 1/1。見 [README](README.md) 及 [SDD](SDD.md)。在本目錄執行 `python3 -m unittest -v`。

## 現況與缺口

M1 未驗證宿主自動載入或模型能力。AC-04 需分別在三個真實環境記錄結果。

## 可用版本

無。
