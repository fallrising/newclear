# 航標燈照亮石墩

左欄為基線，右欄為候選。上排旅人已修橋、站在塔前 (6,3)，下排往東一步抵達 (7,3)。兩版在各自對應的畫格使用相同站位與朝向。

![燈亮前後，每格 320×180](stages.png)

以原有點光源模擬吊燈往小徑一側散出的光。強度由 7 調到 22、作用半徑由 4 格收至 2.5 格，光源中心向南偏 0.85 格、較原版低 0.31 格。石墩迎路的正面、塔腳小徑和站在近處的披風都接到暖光。物件、火焰、光暈和倒影沿用原版。

[原版亮燈](original-lit.png) · [候選亮燈](candidate-lit.png) · [未點燈](unlit.png) · [逐像素結果](result.json)

## 固定條件

基線為 f2376b1700240e490ad1491b7001b360652f0175。兩版都從離線入口跑相同鍵盤流程，含斷橋阻擋、採木、修橋、點塔、重置。固定 seed 7、材質時鐘 12 秒、DPR 1、無 HUD、1280×720。開場、點塔前與重置時，兩版影格逐像素相同。亮燈後，石墩正面固定區域（左上 942,299，寬 26、高 47）的平均像素亮度從 72.8 升到 157.0，以 0–255 的畫面 RGB 加權計算。

從 repo 根目錄重拍：

```sh
base=$(mktemp -d)
git archive f2376b1700240e490ad1491b7001b360652f0175 labs/glyph-crossing | tar -x -C "$base"
npm ci --prefix labs/glyph-optics
CHROME=/path/to/chrome SWIFTSHADER=1 node labs/glyph-crossing/experiments/verify-beacon.mjs "$base/labs/glyph-crossing"
node labs/glyph-crossing/rules.test.mjs
```

## 縮圖讀圖

agy 預設配置先看第一輪四格圖，能分出點燈前後，卻無法辨認兩版石墩的差異。第二輪收窄並增強暖光後，在新工作階段給它兩張未標示版本的點燈縮圖（各 320×180）。它指出右圖木架左端的吊燈從左上方照到石柱正面，也看到人物肩頭與小徑變亮。這是模型讀圖紀錄，AC-4 的兩份真人評審仍待補。
