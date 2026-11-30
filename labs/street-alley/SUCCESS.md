---
project: labs/street-alley
purpose: 雨後街巷第一人稱取件原型
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-11-30
source_commit: 3e76c397ae3dd8b8c64ef80a3878e4d9b14d1da2
---

## 主線與範圍

[設計基線](../../docs/proposals/street-alley/SDD.md)：桌機、雙路、取件返回，無多人。

## 驗收條件

| ID | Given/When/Then | 狀態 | 證據／原因 |
|---|---|---|---|
| AC-1 | Given 起點 When 點擊開始 Then 能走動轉向並暫停恢復 | pending | [煙測](smoke.mjs)僅驗鎖定與提示。 |
| AC-2 | Given 未取件 When 沿任一路探索 Then 可抵達物件但不能穿牆或提前完成 | pending | [路線測試](routes.mjs)雙路與出口條件通過；未專驗穿牆。 |
| AC-3 | Given 已取件 When 返回出口並重開 Then 還原位置與包裹 | passed | Chromium 左右路均完成並重開，位置與提示還原。 |
| AC-4 | Given 三位初見者 When 無提示試玩 Then 至少兩位五分鐘內完成並重開 | pending | 未真人測試。 |

## 現況與缺口

[里程碑紀錄](MILESTONES.md)；沒有獨立試玩或美術審閱。

## 啟動與驗證

見 [README](README.md)。

## 可用版本

原型驗證中，無 usable tag。
