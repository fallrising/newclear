---
project: labs/tiny-tactics
purpose: 在桌面瀏覽器排陣並守住五回合的單人自走棋
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-11-30
source_commit: 4a51edca695b8b847c35fbed1d0983777ecfd9c3
---

# Tiny Tactics 成功契約

## 主線與範圍

單人五回合，三種兵種與固定敵陣。合成、刷新、尋路、裝備及連線屬後續里程碑。

## 驗收條件

| AC | Given / When / Then | 狀態 | 證據 |
| --- | --- | --- | --- |
| AC-01 | Given 三格商店及六格備戰區，When 購買或調位，Then 購買與部署可用，拒絕原因明確且陣容、商店與金幣守恆 | pending | 待執行 |
| AC-02 | Given 固定初態、seed 與操作，When 以不同畫面節奏推進戰鬥，Then 同 tick 同時結算，產生相同事件與勝敗，前後排會影響受擊 | pending | 待執行 |
| AC-03 | Given 回合結束或生命歸零，When 結算後繼續或重開，Then 正確獎懲、復員，五回合後可從初始狀態再玩 | pending | 待執行 |
| AC-04 | Given 正常入口與本機角色包，When 在瀏覽器試玩至整局結束並模擬素材失敗，Then 正式角色及替代棋子皆可辨認，有三階段截圖與操作紀錄 | pending | 待執行 |

## 現況與缺口

待實作與瀏覽器試玩。趣味、難度曲線留待真人評估。

## 啟動與驗證

見 [README](README.md)。

## 可用版本

尚無 usable tag。
