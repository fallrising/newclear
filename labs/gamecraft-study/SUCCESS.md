---
project: labs/gamecraft-study
purpose: 從可重跑的第三方遊戲提煉可移植的遊戲製作模板
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-01
source_commit: 98defb4db873be286f0862af297c92b04fabc4df
---

# Gamecraft Study Lab — 成功契約

## 主線與範圍

第一個研究案例是 Cinderwatch，目標是把觀察轉成能驗證的[場景模板](SDD.md)。已交研究、Godot 原生石渡鎮灰模及第一個可玩章節；沒有真人盲測結論。後續獨立瀏覽器預覽只驗共用素材；不承諾兩端重做整款遊戲。

## 本輪：石渡鎮 Godot 原型

Owner 授權續作 AC-03：固定 Godot 4.5.1，驗證開場自動、首次操作接手、施放命中與重置，並保留畫面及音訊證據。只做一幕，不增加角色、商城、多人或公開部署；AC-04 網頁消費證明另做。真人裝置的趣味與聽感分開記錄。

## 本輪：網頁素材驗證

只做 AC-04：把石渡鎮既有圖集、影格／錨點、出生點與城門地標放入同一個內容包；讓原生 Godot 與單檔網頁都真正讀取。固定版本比對來源雜湊與繪製座標，並回歸原生玩法。不在瀏覽器重做戰鬥或公開部署。

## 石渡鎮靜態美術批次

[#1315](https://github.com/fallrising/newclear/issues/1315)：以可編輯的原始程式與透明 PNG 交付試作角色／怪物／建築，以及五區路線草圖；統一比例、光源，放回同一畫面檢驗。不承諾正式動畫、室內、可走地圖或實裝。

## Godot 場內美術對照

[#1319](https://github.com/fallrising/newclear/issues/1319)：同一關同一鏡頭放入 AC-05 靜態圖，以原版／美術版切換比較真實畫面。保留 AC-03 行為與 AC-04 素材契約；這次不交新動畫或正式地圖。

## 石渡鎮動態回饋

[#1326](https://github.com/fallrising/newclear/issues/1326)：完成新版法師施法姿勢、史萊姆逼近／受擊與守衛步態，替火球加高對比輪廓。保持事件 tick、原版切換和 AC-04 內容包；以靜音原生畫面驗證，不擴新關卡。

## 可玩的溪谷森林

[#1329](https://github.com/fallrising/newclear/issues/1329)：守門成功後由城門進入溪谷森林，四方向走路、橋可通行、水面與林緣擋路、對岸抵達可辨；入口可返回守門後的石渡鎮，任一區可整局重置。不加戰鬥、第三區或 Web 玩法。

## 〈溪林失蹤者〉可玩第一章

[#1332](https://github.com/fallrising/newclear/issues/1332)：兩個既有區域組成一段手動冒險：接委託、可輸可重試的戰鬥、救人護送或追敵追戰、回鎮兩種結局。停止擴圖和打磨素材；不做存檔、新職業、瀏覽器玩法。自動與原生驗收不等於獨立玩家證實好玩。

## 可交給真人的試玩包

[#1339](https://github.com/fallrising/newclear/issues/1339)：把同一章打成離線 Linux x86_64 可執行檔和無劇透指引、回饋表。乾淨目錄原生測雙結局；不增加玩法、不發布公開 release、沒有人類結果就不擴內容。

## macOS 試玩交接

[#1346](https://github.com/fallrising/newclear/issues/1346)：同一章輸出 Universal `.app`，供 Intel／Apple Silicon Mac 試玩；在 Linux 檢查封裝與資源，Mac 實跑、Gatekeeper 與真人盲測另記。不變更玩法、不公開發布或做 Apple 公證。

## 驗收條件

| ID | Given／When／Then | 狀態 | 證據或缺口 |
|---|---|---|---|---|
| AC-01 | Given 固定上游與原始產物，When 重建並在瀏覽器啟動指定 seed，Then 記錄位元相符、真實運行狀態及測試邊界。 | passed | 本機通過；[Cinderwatch 重跑紀錄](docs/cinderwatch.md) |
| AC-02 | Given 第一案，When 拆開規則、渲染、美術、聲音與交付，Then 每項有來源、可採用抽象與不照搬的理由，並有原創場景範例。 | passed | 文件完成；[研究](docs/cinderwatch.md)、[SDD](SDD.md) |
| AC-03 | Given 後續獲准的原創測試場景，When 在 Godot 開啟、接手並重播，Then 可走完同一條互動且能檢視事件、畫面與音訊證據。 | passed | 固定步長重播、靜音、混音與原生窗口通過；[石渡鎮實測](docs/stoneford.md)。未做真人試玩或聽感驗收。 |
| AC-04 | Given 同一內容包，When 瀏覽器載入，Then 同一圖集與場景標記可在網頁辨識，與 Godot 共用來源且不需要複製玩法。 | passed | Godot 與離線 Chromium 自動比對同一來源雜湊與座標；[重跑與截圖](docs/portable-content.md)。 |
| AC-05 | Given 石渡鎮靜態批次，When 比較整批輪廓與夜景及路線，Then 能檢視 4 職業、5 NPC、6 敵人、8 物件、5 張路線地圖及其原始資料。 | passed | [整批圖片、重建驗證及獨立視覺複審](art/README.md)；限靜態概念，不是成品美術驗收。 |
| AC-06 | Given 原生 Godot 守門關卡，When 切換原版與新美術再接手、施法與重播，Then 只改畫面不改事件／內容契約，能用同鏡頭實際截圖決定動畫優先序。 | passed | [原生 A/B、鍵盤實測、行為回歸與獨立審查](docs/art-pass.md)。 |
| AC-07 | Given 新版美術靜音，When 播放巡邏、接手施法及命中，Then 畫面可分辨抬杖／釋放、飛行及受擊，兩版重播事件仍相等。 | passed | [原生靜音 GIF、動作對照、重播回歸及獨立審查](docs/motion.md)。 |
| AC-08 | Given 石渡鎮已守住，When 走到城門並進入溪谷森林，Then 可跨橋到對岸、水不通行、可返回並重置，原場景事件不變。 | passed | [原生流程、阻擋與回程驗證、截圖及獨立審查](docs/creek.md)。 |
| AC-09 | Given 第一次開始章節，When 接委託、跨橋戰鬥後選救人或追敵，Then 能輸掉並重試、兩條路有相異挑戰及回鎮結果，原研究原型仍可重跑。 | passed | [兩路原生通關、失敗／重試、回歸及審查](docs/missing-scout.md)；已達可交盲測，真人盲測未做。 |
| AC-10 | Given Linux x86_64 測試者不安裝 Godot，When 解壓並執行試玩包，Then 可離線進入正式章節、走完兩結局，並取得無劇透操作及回饋表。 | passed | [離線 Linux 匯出與原生雙路實測、試玩指引與回饋表](playtest/README.md)；真人盲測未做。 |
| AC-11 | Given Mac 試玩者，When 取得交叉匯出的 macOS ZIP，Then 包含 Universal `.app`、可載入的章節資源與無劇透指引，且已清楚分列 Mac 原生未驗。 | passed | [封裝／資源檢查、Linux PCK 啟動與 Mac 指引](playtest/README.md)；Mac 原生首啟未驗。 |

## 現況與缺口

已有上游固定版本、原創灰模、原生 Godot 重播與共用內容的離線瀏覽器證據。網頁不複製戰鬥；未驗 Godot Web 匯出、真人趣味或實機聽感。

## 啟動與驗證

上游重建、Chromium 驗證與限制見[研究紀錄](docs/cinderwatch.md)。石渡鎮以 Godot 4.5.1 開啟 `stoneford/project.godot`；[實測](docs/stoneford.md)記錄 CLI 與截圖。結構檢查由 repo 根執行 `python3 scripts/check_indexes.py`，不能代替 runtime。

## 可用版本

`usable_tag: none`。本里程碑未授權發版或部署。
