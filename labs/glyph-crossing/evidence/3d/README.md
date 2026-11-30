# 固定鏡頭驗收

| 凍結標竿 | 灰模 | 開場 | 橋修好、塔未點 | 塔火與暖倒影 |
|---|---|---|---|---|
| [Cinderwatch](cinderwatch.png) | [構圖](blockout.png) | [開場](start.png) | [修橋](bridge.png) | [過關](finish.png) |

[完整正常速度鍵盤錄影](playthrough.webm) · [Chrome、WebGL2 renderer、執行檔指紋與錯誤](run.json)。本次使用 SwiftShader 軟體渲染。所有截圖皆為 1280×720。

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

驗證開啟 `index.html?seed=7&t=12&hud=0&dpr=1`。t 固定水紋和火焰的視覺時鐘，施工和通關後點燈的時間仍正常推進。鍵序、截圖時點及錄影流程均在 [verify.mjs](../../verify.mjs)。程式指紋為依序串接 index.html、vendor/three-r170.js、scene.js、rules.js、play.js 原始位元組的 SHA-256。

另行重拍上游標竿，需將上游 checkout 到上述 SHA，在元件目錄執行：

```sh
node capture-reference.mjs /path/to/cinderwatch comparison.png
sha256sum evidence/3d/cinderwatch.png
```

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
