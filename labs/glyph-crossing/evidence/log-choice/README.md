# 一根木頭，兩條渡河路

兩段錄影都從同一個西岸起點開始，採一次木，點亮同一座塔。錄製時關掉操作列，按鍵經由遊戲的鍵盤入口送入。

| 鋪板過橋 | 救起船夫 |
|---|---|
| ![旅人走過新鋪的橋板](bridge.png) | ![船從水面接近舊渡口的刻記](ferry.png) |
| [下載完整橋路 WebM](bridge.webm) | [下載完整水路 WebM](ferry.webm) |

Neon 建議以木板下沉、船身撬正兩個相反的動作說明木頭的用途。船上另有橋下視點。前往東岸後可以繼續走到塔，也可以按 R 重選。設計取材自載客、環境互動和乘船的視點變化。[Danfo Run](https://x.com/eureka_seamless/status/2103938108668420286) · [Small Magic](https://x.com/BlendiByl/status/2126227003057865207) · [What the Water Keeps](https://x.com/kevin_t_ngo/status/2119868968307695818)

從元件目錄執行以下指令。需要 Playwright Core、Chromium，以及 Playwright 錄影用的 FFmpeg。

```sh
node rules.test.mjs
CHROME=/path/to/chrome CHOICE_CAPTURE=/tmp/ford-captures node experiments/verify-log-choice.mjs
```

3D 錄影使用 1280×720、seed 7、DPR 1 與正常動態。瀏覽器測試另於 390×844、減少動態模式，以觸控在 3D 與 2D 入口驗證撐渡、錯誤方向、各階段重置及進入引航燈。真人首次看見兩個用途的比例與二次遊玩意願待觀察。

十關離線包已收錄本次第一關，完整解壓後開啟 `fog-ferry/index.html`。此里程碑版本的 SHA-256 為 `5149c4c8378299d37505c2b3f0ab55fee9108eee7c7129b1c43e64ed57306068`。[下載 ZIP](https://raw.githubusercontent.com/fallrising/newclear/36c55e7662e7f3d771a4e3774266ced26f05b0a2/labs/glyph-crossing/evidence/passage/fog-ferry-ten.zip) · [重建方法](../../docs/fog-harbour.md)

[手機橋下](phone-midriver.png) · [手機靠岸](phone-landed.png)。390×844、正常動態、固定環境時間。中途旋轉螢幕再轉回，以及失去再恢復 WebGL，兩次均逐像素回到同一橋下畫面。靠岸後以西岸樹冠比對，與開場取景一致。重設後整張畫面與開場一致。重跑使用 `CHROME=/path/to/chrome FERRY_CAMERA_CAPTURE=/tmp/ford-phone node experiments/verify-ferry-camera.mjs`。

上架的 WebM 只裁去遊戲等待第一次按鍵的開頭，橋路 6 秒、水路 4 秒；逐鍵操作、施工、撐渡與點塔按原速保留。測試預設會輸出包含等待時間的未裁切檔。
