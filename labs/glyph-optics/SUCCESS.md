---
project: labs/glyph-optics
purpose: 字元光學台：WebGL 局部 grid 與後處理比較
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
| AC-1 | Given 同一傷痕 When 移動鏡頭 Then 鄰格投影誤差不超過一畫素 | pending | 尚待實作及 runtime 驗證。 |
| AC-2 | Given 同一場景 When 比較兩種 renderer Then 產生幀時間報告 | pending | 尚待實作及 runtime 驗證。 |
| AC-3 | Given 公開材質模組 When 宿主建立並釋放兩次 Then 提供採用範例且資源不持續增長 | pending | 尚無實作或量測 |

## 現況與缺口

尚待實作及 runtime 驗證。

## 啟動與驗證

目前只有設計；依 SDD 的實施順序開發，無可啟動服務。

## 可用版本

無 release。
