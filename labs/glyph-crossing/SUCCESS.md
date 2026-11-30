---
project: labs/glyph-crossing
purpose: 霧渡口：單人字元 RPG 第一關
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
| AC-1 | Given 斷橋 When 嘗試渡河 Then 保持西岸座標 | passed | [真實 Chrome 驗證](verify.mjs)；[終點](evidence/finish.png) |
| AC-2 | Given 新局 When 採木修橋抵達燈塔並重玩 Then 過關後還原 | passed | [真實 Chrome 驗證](verify.mjs)；[終點](evidence/finish.png) |
| AC-3 | Given 初見玩家 When 無提示試玩 Then 多數能解釋互動 | pending | Chrome 鍵盤測試已過；仍缺初見真人試玩。 |

## 現況與缺口

Chrome 鍵盤測試已過；仍缺初見真人試玩。

## 啟動與驗證

直接以桌面 Chrome 開啟 `index.html`（不需 server）。自動驗證：在此目錄 `npm install --no-save --package-lock=false playwright-core@1.65.1` 後 `node verify.mjs`，需已安裝 Chrome。

## 可用版本

無 release。
