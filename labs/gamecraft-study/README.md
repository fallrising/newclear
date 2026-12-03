# Gamecraft Study Lab — 從作品學做遊戲

> **狀態：石渡鎮已有 Godot 原生可玩灰模；已驗證同一內容包也能在瀏覽器離線讀取。** 主線與驗收見 [SUCCESS.md](SUCCESS.md)。

選一款可查來源、可重跑的作品，分開記錄作品實際做了什麼、我們為何採用其中某個設計，以及怎麼用原創小場景證明它有效。一次研究應產出能在第二個場景重用的做法，而不只是風格摘要或複刻。

## 第一案：Cinderwatch

- [固定版本研究與重跑紀錄](docs/cinderwatch.md)：開場自動演出與手動接手、Three.js 微縮視覺、程式生成美術、Web Audio，以及單檔交付。
- [場景模板 SDD](SDD.md)：共用素材、場景劇本、原創範例與回放驗收。第一個候選「石渡鎮夜間守門」以 Godot 為主，網頁先做同批素材的消費證明。
- [任務板](docs/tasks/BOARD.md)／[issue #1302](https://github.com/fallrising/newclear/issues/1302)。

## 試玩：〈溪林失蹤者〉

用 **Godot 4.5.1** 開啟 [`stoneford/project.godot`](stoneford/project.godot)，按 **F5** 直接進入章節。用方向鍵或 WASD 移動、按 `E` 行動、按住 `Space` 施法；戰敗可按 `R` 重試。[不劇透的操作、實跑和驗收](docs/missing-scout.md)。

也可用[離線盲測包](playtest/README.md)，試玩端不需裝 Godot。Linux x86_64 已實跑；macOS Universal 已交叉匯出，等待 Mac 上首啟。

## 研究原型：石渡鎮夜間守門

在同一個專案開啟 `stoneford/main.tscn` 後按 **F6**。開場自動演出；`A/D` 或左右方向鍵接手，`Space` 施法，`R` 重置，`M` 靜音，`H` 切換 HUD。只需命中一隻史萊姆。

預設以新版美術開場，按 `V` 即時切回原版（不重置關卡）。新版已有法師抬杖、對比火球、史萊姆受擊和守衛步態，見[靜音實跑 GIF 與動作畫面](docs/motion.md)。另有[靜態美術 A/B 對照](docs/art-pass.md)與[原型的重播驗證](docs/stoneford.md)。仍是單場景原型，不是 Godot Web 匯出，也沒有公開部署。

## 可接著走到溪谷森林

擊中史萊姆後往右走到城門標記，按 `E` 進入第二個區域；用 `WASD` 或方向鍵過橋。西側入口按 `E` 返回石渡鎮，`R` 整局重置。見[原生畫面與完整操作](docs/creek.md)。

## 離線網頁素材預覽

從 `stoneford/` 執行 `python3 web/build.py --output /tmp/stoneford.html` 後直接開啟 HTML。可切換待機與施法姿勢，查看同一出生點、城門與腳底錨點；不含戰鬥。見[內容契約、跨端比對與實際截圖](docs/portable-content.md)。

## 靜態美術批次

[石渡鎮原創美術提案](art/README.md)可一次檢視 15 張角色與敵人、8 組建築結構、5 區路線與一張夜景樣板，並取用原始程式、透明 PNG 與 manifest。其中六件已在守門關卡做可切換的原生測試；其餘仍是靜態概念。

## 與鄰近 lab 的分工

- [`glyph-crossing`](../glyph-crossing/) 已拿 Cinderwatch 當特定關卡的畫質標竿；[`glyph-optics`](../glyph-optics/) 驗證渲染與材質。此處不另建它們的 renderer 或場景。
- [`pixelorama-class-showcase`](../pixelorama-class-showcase/) 驗證 `.pxo` 到瀏覽器的素材管線；此處學的是如何把素材、玩法、鏡頭、音訊與驗收拼成一幕，不另做素材編輯器。

Cinderwatch 可在固定 checkout 獨立重跑；本 lab 沒有搬入 Cinderwatch 的程式、圖像、音訊或引擎。
