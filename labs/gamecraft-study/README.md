# Gamecraft Study Lab — 從作品學做遊戲

> **狀態：已建立研究與模板基線；尚未製作本 lab 的可玩原型。** 主線與驗收見 [SUCCESS.md](SUCCESS.md)。

選一款可查來源、可重跑的作品，分開記錄作品實際做了什麼、我們為何採用其中某個設計，以及怎麼用原創小場景證明它有效。一次研究應產出能在第二個場景重用的做法，而不只是風格摘要或複刻。

## 第一案：Cinderwatch

- [固定版本研究與重跑紀錄](docs/cinderwatch.md)：開場自動演出與手動接手、Three.js 微縮視覺、程式生成美術、Web Audio，以及單檔交付。
- [場景模板 SDD](SDD.md)：共用素材、場景劇本、原創範例與回放驗收。第一個候選「石渡鎮夜間守門」以 Godot 為主，網頁先做同批素材的消費證明。
- [任務板](docs/tasks/BOARD.md)／[issue #1302](https://github.com/fallrising/newclear/issues/1302)。

## 與鄰近 lab 的分工

- [`glyph-crossing`](../glyph-crossing/) 已拿 Cinderwatch 當特定關卡的畫質標竿；[`glyph-optics`](../glyph-optics/) 驗證渲染與材質。此處不另建它們的 renderer 或場景。
- [`pixelorama-class-showcase`](../pixelorama-class-showcase/) 驗證 `.pxo` 到瀏覽器的素材管線；此處學的是如何把素材、玩法、鏡頭、音訊與驗收拼成一幕，不另做素材編輯器。

本 lab 目前沒有自己的啟動命令；上游可在固定 checkout 重跑。沒有搬入上游程式、圖像、音訊或引擎，不發布、不部署。
