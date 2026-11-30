---
project: labs/glyph-crossing
purpose: 霧渡口：單人字元 RPG 第一關
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-11-30
source_commit: d8e8a527ceab07f679256215e4c0882cdffddc1b
---

## 主線與範圍

交付固定鏡頭、可操作的 WebGL2 單人第一關。以指定 Cinderwatch 影格為標竿，先驗灰模構圖，再以同一鏡位驗收採木、架橋與點塔。保留原 9×7 規則與 2D 對照。多人、後續關卡另案。[設計](SDD.md)

本次 AC-4 修訂聚焦渡口辨識度：東岸以石墩、吊臂與懸掛號燈形成剪影，修橋由西向東逐板落位。用原標竿、原鏡位與原鍵序重拍，AC-3/4 仍依真人驗收。

## 驗收條件

| ID | Given/When/Then | 狀態 | 證據／原因 |
|---|---|---|---|
| AC-1 | Given 斷橋 When 嘗試渡河 Then 保持西岸座標 | passed | Chrome 鍵盤在 (3,3) 連走向東仍受阻，無木材施工維持中斷。[測試](verify.mjs) |
| AC-2 | Given 新局 When 採木修橋抵達燈塔並重玩 Then 過關後還原 | passed | 重複採木仍為一份、修橋扣木、(7,3) 完成；R 後再驗阻擋與採木。[錄影](evidence/3d/playthrough.webm) · [執行紀錄](evidence/3d/run.json) |
| AC-3 | Given 3–5 名初見玩家 When 無攻略、無口頭提示試玩 Then 多數獨立完成並說出採木與架橋的變化 | pending | 尚無初見者紀錄。 |
| AC-4 | Given 固定標竿 When 各自審閱無 HUD 三階段圖及實機錄影 Then 兩位非實作者五項皆通過 | pending | [標竿、三階段與評審表](evidence/3d/README.md)已備，尚缺兩份獨立人審。 |

## 現況與缺口

3D 鍵盤流程已驗。依 owner 指示，AC-3 初見者試玩與 AC-4 兩份獨立人審延期。恢復時沿用原驗收條件。

## 啟動與驗證

[遊戲入口與控制](README.md) · [環境、版本、重跑命令](evidence/3d/README.md)

## 可用版本

主線待真人驗收，無 usable tag。

## 代理試玩研究

三個 pi 模型路由依相同終點、按鍵與觀察預算進行 HUD／純畫面試玩。驗收此研究以可重跑的程式、逐格結果及可追溯的設計決策為準。[實驗方法](experiments/README.md)

本輪設計回顧選擇調整 HUD 的互動失敗回饋。驗證空手在木棚或斷橋按 E 能辨認可採物、帶木者在錯誤岸格按 E 能得知橋頭方位，並用同一 pi 試玩條件重跑先前帶木未修橋的 GLM 文字局。

## 純畫面互動回顧

在固定 seed、鏡位與純畫面輸入下，DeepSeek V4.1 Flash 與 GPT-6.2 Sol 各跑兩局。依逐鍵證據挑選最早且重複出現的障礙，只調整一項互動線索，再以相同模型與局數重測。每局 12 輪，每輪最多四鍵，240 秒包含服務等待，允許一次僅修正輸出格式的回覆。若任一模型兩局均未留下可用行為，記錄證據缺口。
