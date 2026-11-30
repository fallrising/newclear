---
project: labs/glyph-commons
purpose: 共享渡口：多人權威世界與斷線復原
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-11-30
source_commit: 2b23ef7a81c2e0fa298bf4045176dfafa9ab9d45
---

## 主線與範圍

見[項目設計與非目標](SDD.md)。

## 驗收條件

| ID | Given/When/Then | 狀態 | 證據／原因 |
|---|---|---|---|
| AC-1 | Given 同一枯木 When 兩人採集 Then 只產一份木材 | pending | 尚待實作及 runtime 驗證。 |
| AC-2 | Given 已提交命令 When 重啟重連重送 Then actor 不變且不再結算 | pending | 尚待實作及 runtime 驗證。 |
| AC-3 | Given 協定與示例 When 兩人通關 Then 留存可回放事件及畫面狀態映射 | pending | 尚無實作或回放 |

## 現況與缺口

尚待實作及 runtime 驗證。

## 啟動與驗證

目前只有設計；依 SDD 的實施順序開發，無可啟動服務。

## 可用版本

無 release。
