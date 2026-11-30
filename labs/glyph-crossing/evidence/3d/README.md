# 固定鏡頭驗收

| 凍結標竿 | 灰模 | 開場 | 橋修好、塔未點 | 塔火與暖倒影 |
|---|---|---|---|---|
| [Cinderwatch](cinderwatch.png) | [構圖](blockout.png) | [開場](start.png) | [修橋](bridge.png) | [過關](finish.png) |

[完整正常速度鍵盤錄影](playthrough.webm) · [Chrome、WebGL2 renderer、執行檔指紋與錯誤](run.json)。本次使用 SwiftShader 軟體渲染。階段截圖皆為 1280×720。

本輪受測版本為 `244d6f1562a72ac65e9dd241c62020e5a441576f`。Chromium 159.0.8154.6 通過 AC-1/2，瀏覽器錯誤為零。以桌面 Chromium 在候選版重拍的開場、完工、過關三張 PNG 與已提交的檔案逐位元組相同。錄影與 run.json 由同一次執行產生。[候選版與驗收交接](../../docs/candidate.md)

本版東岸用帶水位刻度的方石墩承托木吊臂、銅頂號燈與雙色旗。橋板由西向東依序落位。這些模型由 scene.js 在啟動時產生。

## 標竿與取捨

開工先固定上游 `6640b81286df8b1fd2e5a745b48211c4a9323f83` 的預設鏡頭。從上游 index.html 以 seed 7、manual、noscale 開局，呼叫上游 tick 360 次，每次 1/30 秒，最後一幀渲染後擷取。已凍結影格 SHA-256 為 `caa07588aa947b7268a898fa8387538130448afc8521b26d56a8861b90ae4f3c`。以已提交圖片供評審。到其他機器重拍時輸出到新檔，字型及 GPU 會影響像素。灰模先配置西棚、河槽、兩側橋頭、玩家與東塔，實作沿用其正交鏡頭位置。

| 上游模組 | 此關的決定 |
|---|---|
| src/10-gfx.js | 沿用局部材質細節的概念，自製石面顆粒和字元貼花。 |
| src/20-post.js | 固定正交構圖與低解析度畫布，直接呈現遊戲視野以保持鍵盤路線清晰。 |
| src/31-terrain.js | 依整數格重建河槽與不規則岩岸，保留一格跨度。 |
| src/32-props.js | 用本關的木棚、橋板、石砌火塔與旅人取代塔防物件，以 reducer 狀態驅動畫面。 |
| src/33-flora.js | 自製分層松枝及可採伐枯樹，樹冠與帶斧痕的樹樁各有獨立幾何。 |

單一 Three.js r170 在本機由上游 tools/build.py 的 three_classic() 轉成 classic script，可直接開啟 file URL。第三方檔案與授權如下，皆取自上述固定版本。

| 本地檔案 | 上游來源 | 授權 |
|---|---|---|
| vendor/three-r170.js | vendor/three.module.min.js，使用 tools/build.py 的封裝方式 | [Three.js MIT](../../vendor/LICENSE-three.txt) |
| vendor/LICENSE-three.txt | vendor/LICENSE-three.txt，原文保留 | Three.js MIT |
| vendor/LICENSE-cinderwatch.txt | LICENSE，原文保留 | Cinderwatch MIT |
| evidence/3d/cinderwatch.png | 自該版本 index.html 實機渲染 | [Cinderwatch MIT](../../vendor/LICENSE-cinderwatch.txt) |

## 重跑

在 labs/glyph-crossing 執行。使用桌面 Chrome 或以 CHROME 環境變數指定 Chrome 執行檔。

```sh
npm install --no-save --package-lock=false playwright-core@1.65.1
npx playwright-core install ffmpeg
node verify.mjs
```

驗證開啟 `index.html?seed=7&t=12&hud=0&dpr=1`。t 固定水紋和火焰的視覺時鐘，施工和通關後點燈的時間仍正常推進。鍵序、截圖時點及錄影流程均在 [verify.mjs](../../verify.mjs)。預設 3D 入口的指紋依序串接 index.html、touch-controls.css、vendor/three-r170.js、scene.js、rules.js、controls.js、bell.js、play.js 的原始位元組，再計算 SHA-256。

另行重拍上游標竿，需將上游 checkout 到上述 SHA，在元件目錄執行：

```sh
node capture-reference.mjs /path/to/cinderwatch comparison.png
sha256sum evidence/3d/cinderwatch.png
```

## Opus 5.5 設計與畫面預審（2026-11-30）

在主線 `45deef269666646509e87e63d173dd40a1939e75` 的獨立副本重跑 verify.mjs。Chrome 153.0.8010.12、SwiftShader WebGL2 完成 AC-1/2，瀏覽器錯誤為零。另以滑鼠點 HUD 方向鍵、模擬 WebGL context 遺失並確認輸入停止、關閉 WebGL 後開啟 2D 備用版並移動，均通過。該次三張新 PNG 和 run.json 與當時的存檔逐位元相同。

Claude Code 2.1.317 使用 `claude-opus-5-5`，直接收到 SDD、固定標竿及三張原尺寸 PNG。模型未操作遊戲或觀看錄影，且事前看過設計和階段名稱。以下記錄其視覺判斷。

| 項目 | 模型判定 | 觀察 |
|---|---|---|
| 焦點 | 不足 | 開場石塔與棚屋爭奪注意力，場景明暗層次弱。 |
| 角色剪影 | 通過 | 紅披風與手燈在綠地及灰石前都可辨。 |
| 深度 | 不足 | 島塊斷面可見，場內岸坡與細橋樁的落差感弱。 |
| 路線 | 通過 | 淺色路面與相對的兩側橋頭指向東岸號燈。 |
| 三階段 | 可辨，細節不足 | 可見樹樁、接合的橋板與號燈點亮。斧痕不明顯，橋下暖倒影與東岸燈的關係難讀。 |

模型建議後續美術優先強化終局燈火與河面的視覺關係，以及採木後材料去向的線索。設計審查另指出階段檔名會透露答案，建議真人辨識階段時先提供無標籤、亂序圖片，請審者自行排序並描述差異。固定標竿含 HUD，比較時應聚焦場景本身。SDD 已要求任一項看不出就改圖重驗，兩位非實作者皆通過才算驗收。

## 真人記錄（待驗）

初見者只開遊戲入口，觀察者不解說；每人分別記錄是否獨立完成，結束後請他描述採木與架橋各改變了什麼。收滿 3–5 份匿名紀錄再統計多數。

兩位非實作者請各自用原尺寸開啟標竿、三張無 HUD 圖及錄影，逐格填「過／不過」和看得見的理由。各自交卷後再彙整；任一不過就依理由改圖並用原標竿重驗。

| 判定項 | 評審一 | 評審二 |
|---|---|---|
| 視線焦點 | 待驗 | 待驗 |
| 旅人披風與手燈剪影 | 待驗 | 待驗 |
| 岸坡、橋墩、投影的深度 | 待驗 | 待驗 |
| 可走路線與河槽 | 待驗 | 待驗 |
| 三階段不用文字即可區分 | 待驗 | 待驗 |

## 代理自行遊玩（2026-11-30）

目標是觀察代理收到遊戲回饋後，能否自行決定下一步並完成第一關。受測版本為 `db02f28` 主線的元件。協調者將通關目標交給全新 Claude Code Opus 5.5 玩家工作階段，未提供 SDD、原始碼、測試路線或格點答案。玩家只能呼叫本機瀏覽器的 MCP 工具，每次選 0–4 個遊戲按鍵，取得實際截圖、每鍵之後的 HUD 文字與最終 HUD。上限為 18 次工具呼叫、6 分鐘。無人工接手。此處的跨代理協作由協調者派工與回收紀錄，瀏覽器工具使用 MCP。

| 呼叫 | 畫面或動作回饋 |
|---|---|
| 1 | 觀察開場，讀到前往東岸的目標及斷橋狀態。 |
| 2–4 | 玩家誤把木棚旁的木柴堆當成資源，在 (1,2) 及 (0,2) 嘗試施工，兩次失敗。 |
| 5 | 改到枯樹旁 (2,2) 按 E，木材從 0 升為 1。 |
| 6 | 在西側橋頭 (3,3) 施工，扣除木材，橋變為已修。 |
| 7 | 逐格通過 (4,3) 到 (7,3)，HUD 回報第一關完成，玩家停止。 |

此次共 7 次工具呼叫、14 次按鍵。代理表示本機截圖內中文字顯示為方框，判斷時用到工具回傳的 HUD 文字。本次觀察是一局固定 seed、有文字輔助的代理遊玩，尚未量測多次成功率、跨模型差異或純畫面遊玩的表現。[瀏覽器逐鍵回饋](agent-play.ndjson)

獨立核對代理僅讀取控制程式與逐鍵紀錄，確認 10 次移動、4 次互動、兩次失敗、採木、扣木、過橋與終點回報。留存的逐鍵檔只含文字；它本身無法驗證圖片內容或代理身分。模型身分另由本次 Claude CLI 回傳的 modelUsage 核對。
