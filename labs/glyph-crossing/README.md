# 霧渡口

**實驗已於 2026-12-01 封存。** 十關原型、素材、測試和決策紀錄留供重玩與研究。[封存回顧](SUCCESS.md#封存回顧) · [當時提供給 owner 的試玩版](https://raw.githack.com/fallrising/newclear/de526782bed3a18bf003c5515af6e93246fc55c8/labs/glyph-crossing/index.html)

[下載十關離線遊戲（ZIP）](https://raw.githubusercontent.com/fallrising/newclear/5cf2924a03ff87663aa42f99abba82c4c9e882f6/labs/glyph-crossing/evidence/passage/fog-ferry-ten.zip)。完整解壓後以桌面 Chrome 開啟 `fog-ferry/index.html`。打完一關即可繼續下一關，各章也能單獨重玩。[後半航程實拍與設計決策](docs/fog-harbour.md)

第四關的白標外有艘斷槳小艇。聽到鈴聲時可以轉舵，在兩道礁脊間拖它回港。完整離線包內開啟 `reef.html`，選「轉舵尋聲」。[實際操舵錄影](evidence/bell-run/rescue.webm) · [斷纜灣的玩法與結局](docs/reef.md#斷纜灣)

第一關的木材只夠用一次。你可以鋪好斷橋，或把木頭遞給卡在橋下的船夫，坐船過河。[鋪橋實機畫面](evidence/log-choice/bridge.png) · [橋下實機畫面](evidence/log-choice/ferry.png) · [兩條路線錄影與重跑](evidence/log-choice/README.md) 救船後可在第二關循魚印找到南泊位。[水道與手機實拍](docs/ferry-lights.md#第一關選擇延續到泊位) 從南泊位登船後，兩只小箱已在船上，先重配兩艙再裝岸上的大箱。[第三關手機實拍](evidence/south-cargo/mobile.png)

第一關西岸保留一座收起纜繩的木絞盤。[桌面改前／改後](evidence/shore-winch/desktop.jpg) · [手機改前／改後](evidence/shore-winch/mobile.jpg)

[三關候選版、剩餘兩項真人驗收與自動化交接](docs/candidate.md)

[南泊位初見試玩（ZIP）](https://raw.githubusercontent.com/fallrising/newclear/main/labs/glyph-crossing/evidence/playtest/fog-ferry-f2e2772b.zip)。完整解壓，用桌面 Chrome 開啟最外層的「開始.html」，即可從第二關接到第三、四關。[南泊位主持人觀察表](docs/south-first-play.md)

[第三、四關玩家試玩包（ZIP）](https://raw.githubusercontent.com/fallrising/newclear/main/labs/glyph-crossing/evidence/playtest/fog-ferry-b28ecb73.zip) · [主持人觀察表與重建方法](docs/ballast-reef-playtest.md)

直接用桌面 Chrome 開啟 [index.html](index.html)。方向鍵移動，E 互動，R 重玩。畫面下方也有操作按鈕。瀏覽器無法建立 WebGL2 時，入口會顯示 [Canvas 2D 對照版](reference-2d.html)連結。遊戲資產隨專案提供，可離線遊玩。 勾選操作列下方的「霧鐘」後，到塔點燈時會響一聲。[試聽通關鐘聲](evidence/harbor-bell/victory.webm)

點塔後再按 E 或點「前往碼頭」可接續第二關[引航燈](harbour.html)，再登船挑戰第三關[壓艙](ballast.html)。配平出航後可進入第四關[過礁](reef.html)，讀潮流、掌舵穿過三道礁門。新關卡使用可離線開啟的 SVG 場景，支援鍵盤與畫面按鈕。[第三關設計與實拍](docs/ballast.md) · [第四關設計與試玩重點](docs/reef.md)

[設計](SDD.md) · [驗收狀態](SUCCESS.md) · [三階段實拍與重拍方法](evidence/3d/README.md)

[三模型代理試玩方法與決策](experiments/README.md) · [逐局結果與設計回顧線索](evidence/player-matrix/README.md)

[西岸施工格實測](evidence/bridge-site/README.md) · [Opus 5.5 美術、劇本與代碼點評](evidence/bridge-site/opus-review.md)

[霧港後半航程、逐關入口與實拍](docs/fog-harbour.md)

## 一塊橋板的木紋試用

用桌面 Chrome 開啟[試用版](index.html?plank=glyph)，採木並修好橋後看從西岸數第四塊橋板。直接開啟原入口即可對照。兩版都能從本機檔案離線遊玩。

![修橋後的同鏡位裁切，左側原版，右側局部材質](evidence/plank-trial/comparison.png)

左為原版，右為試用版。兩圖皆從 1280×720 實拍等比例放大三倍，完整畫面見[原版](evidence/plank-trial/original.png)與[試用版](evidence/plank-trial/glyph.png)。目前鏡位下，較深的板面容易看見，個別符號很難辨識。此版保留為可選試用。

試用版沿用本關的 Three r170、種子、視覺時鐘與旅人暖燈。木材質僅用於這塊板子的上表面，其 UV0 完整覆蓋 16×16 字格。為支援 file URL，隨附由字元光學台 ES module 打包的 classic script（本倉庫 MIT，來源版本 b14e807a8490b7e47add598cb0d58e7829808acf）。從本目錄重建及重拍：

```sh
npm ci --prefix ../glyph-optics
../glyph-optics/node_modules/.bin/esbuild ../glyph-optics/glyph-kit.js --bundle --format=iife --global-name=CrossingGlyphOptics --outfile=vendor/glyph-kit.js
node rules.test.mjs
CHROME=/path/to/chrome node experiments/verify-plank.mjs
```

可加 SWIFTSHADER=1 重拍軟體 WebGL2 版本。[像素比較與 renderer 紀錄](evidence/plank-trial/result.json)

[航標燈點燃前後的 320×180 對照與重拍方法](evidence/beacon-light/README.md)
