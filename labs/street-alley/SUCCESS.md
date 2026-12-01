---
project: labs/street-alley
purpose: 雨後街巷第一人稱取件原型
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-01
source_commit: 30372280b644b307e0060a981606f8b11a890d4c
---

## 主線與範圍

[設計基線](../../docs/proposals/street-alley/SDD.md)：桌機、雙路、取件返回，無多人。

## 驗收條件

| ID | Given/When/Then | 狀態 | 證據／原因 |
|---|---|---|---|
| AC-1 | Given 起點 When 點擊開始 Then 能走動轉向並暫停恢復 | pending | [煙測](smoke.mjs)驗鎖定與提示；[暫停回歸](pause-wall.mjs)驗 Esc、暫停輸入與恢復。轉向尚未獨立斷言。 |
| AC-2 | Given 未取件 When 沿任一路探索 Then 可抵達物件但不能穿牆或提前完成 | passed | [路線](routes.mjs)驗雙路與出口；[牆面回歸](pause-wall.mjs)驗正向持續行走受立面阻擋。 |
| AC-3 | Given 已取件 When 返回出口並重開 Then 還原位置與包裹 | passed | Chromium 左右路均完成並重開，位置與提示還原。 |
| AC-4 | Given 三位初見者 When 無提示試玩 Then 至少兩位五分鐘內完成並重開 | pending | 未真人測試。 |

## 現況與缺口

[里程碑紀錄](MILESTONES.md)；沒有獨立試玩或美術審閱。

## 啟動與驗證

見 [README](README.md)。

## 可用版本

原型驗證中，無 usable tag。

## M4 對抗循環

方向與 AC 見 [SDD 修訂](../../docs/proposals/street-alley/SDD.md)。技術驗收：`node routes.mjs`。初見者是否理解風險、選路原因與重玩意願，仍需真人記錄。

## 末班修車舖獨立預覽

本輪驗收看[場景提案與實機證據](evidence/last-spoke.md)。要求無 HUD 可辨識出發店面與招手目的地、同一虛構遭遇的兩個回應、交輪收工與重試，以及正式產物的連續遊玩紀錄。初見時長與體驗另外觀察。

獨立預覽在正式建置走通雙路、失手取回和重試。最新正常時鐘視覺盲玩從首個自主操作到完成約 87.6 秒，含等待模型接手則為 111.5 秒。較早版本也有未完成的場次。[連續實機](evidence/last-spoke-live.webm)與[全部測試界線](evidence/last-spoke.md)；真人時長與重玩意願待確認。
