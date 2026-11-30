# 字元光學台

用同一棵樹、橋板、水面與行走人偶比較 UV 局部字元及螢幕空間選字。可切換傷痕、旋轉鏡位、播放相同軌跡，或用 Focus 和 Zoom 近看材質。需要 WebGL2。

## 啟動

在本目錄使用 Node 24 與 npm。

```sh
npm ci
npm run dev
npm run build
```

## 匯入材質包

將 `glyph-kit.js` 與 `atlas.js` 放在同一目錄。已以 Three.js r170（0.170.0）驗證。宿主提供已安裝字型的瀏覽器 DOM、Three.js、renderer 及繪製時序。

```js
import * as THREE from 'three';
import { createGlyphKit } from './glyph-kit.js';

const kit = createGlyphKit({ THREE, seed: 31 });
const wood = kit.makeSurface('wood'); // 'water'、'ember' 也可用
const mesh = new THREE.Mesh(geometry, wood);
scene.add(mesh);
const mask = new Uint8Array(256);
mask[7 * 16 + 8] = 1;
kit.setScar(wood, mask);
kit.setWarmLight({
  position: new THREE.Vector3(1, 2, 1),
  color: new THREE.Color(1, 0.49, 0.16), // linear RGB
  intensity: 6
});
kit.setTime(seconds);
renderer.render(scene, camera);

const id = kit.makeIdMaterial(wood);
mesh.material = id; // 由宿主繪入無 MSAA、無色彩轉換的 RGBA8 target
// ID pass 完成後還原 mesh.material = wood。
scene.remove(mesh);
kit.dispose(); // 可重複呼叫；宿主釋放自己的 geometry 與 target
```

網格提供 local position、normal、無重疊的 UV0。Y 向上，地圖 x/y 對應 X/Z。每個材質有自己的 16×16 格遮罩，索引為 `u + 16*v`，0 完整、1 移除。setScar 複製傳入資料。色彩與 ID 共用遮罩；ID 解碼為 `R + 256*G - 1`（R/G 為 byte），清黑代表背景。同一個 kit 以 seed 和建立順序決定格紋。宿主控制相機、resize、RAF、渲染目標及遮擋。

## 自動驗收

```sh
CHROME_BIN=/path/to/chrome npm test
CHROME_BIN=/path/to/chrome npm run bench
# 有顯示器的桌機，使用實體 GPU
CHROME_BIN=/path/to/chrome npm run bench:gpu
# headless 軟渲染
SWIFTSHADER=1 CHROME_BIN=/path/to/chrome npm run bench
```

若 Chrome 安裝於標準位置可省略 CHROME_BIN。測試啟動臨時 Vite，寫入 `evidence/`。AC-1 以相機、模型矩陣和實際 UV 三角形推算位置，在 framebuffer 量格中心。保留場景遮擋，按物件讀 ID 以消除跨 mesh 同號。另比較正常畫面的砍格與完整格，以及帽沿、炭火的可見字紋。AC-2 每組在 1280×720、DPR 1 暖機 5 秒，再採 30 秒 RAF 間隔。instances 指實際 InstancedMesh 實例數。

| 局部材質 | 螢幕字元 | 離屏 ID |
|---|---|---|
| ![物件局部材質](evidence/local-0.png) | ![螢幕格降採樣](evidence/screen-0.png) | ![局部材質原始 ID](evidence/id-0.png) |

| 材質 | 同鏡位開／關 | 近拍 |
|---|---|---|
| 木 | [開](evidence/wood-on.png)／[關](evidence/wood-off.png) | [木紋](evidence/wood-close.png) |
| 水 | [開](evidence/water-on.png)／[關](evidence/water-off.png) | [暖色反射](evidence/water-close.png) |
| 炭火 | [開](evidence/ember-on.png)／[關](evidence/ember-off.png) | [炭火字元](evidence/ember-close.png) |

A 採用時應核對 mesh 尺寸與 UV 展開。樹冠和橋板都固定為 16×16 格；在同一鏡位，樹冠上的字會較大。

兩模式共用 seed、遮罩與光照方程。螢幕路徑先畫常規幾何，再於 9px 螢幕格取九點平均，依當前字型的實測筆畫面積選字。水的暖色反射採用波面法線、燈光和視角的一次高光計算。此 fixture 只有一處暖光，先保留解析近似，未加入額外的鏡像反射 pass。半解析模式用於螢幕比較路徑的場景 target；ID 維持完整 framebuffer 解析度。

## 實體 GPU 自動驗收

在有 GPU 的桌面工作階段執行以下命令（Node 24）。Windows 可自動找到已安裝的 Chrome 或 Edge，其他安裝位置可用 CHROME_BIN 指定。腳本自行啟動 Vite、開啟瀏覽器、固定鏡位軌跡、收集兩組樣本，再關閉測試視窗。

```sh
npm ci
npm run bench:gpu
```

硬體模式先從實際 WebGL2 context 讀取 renderer。辨識到軟渲染或無法確認硬體名稱時會在採樣前退出。完成後將硬體名稱、瀏覽器版本、幀間隔 p50/p95、draw calls 與 instances 存入 `evidence/benchmark-gpu.json`。任一模式 p95 超過 33 ms 會保留報告並以非零狀態結束。無顯示桌面但可使用實體 GPU 的 runner 可執行 `npm run bench:gpu -- --headless`，結果另存 `evidence/benchmark-gpu-headless.json`。

## 授權

原創 fixture、程式與截圖沿用倉庫 [MIT](../../LICENSE)。Three.js 與 Vite 為 MIT，Puppeteer Core 為 Apache-2.0。開發依賴的版本及授權見 [npm lockfile](package-lock.json)。字型由作業系統提供，atlas 在 runtime 烘製。Cinderwatch、Ansenjeo 為設計參考，詳見 [SDD](SDD.md)。

[完整驗收與缺口](SUCCESS.md)
