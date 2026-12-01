# 案例 01 — Cinderwatch

來源：[kevintngo/cinderwatch@6640b81286df8b1fd2e5a745b48211c4a9323f83][src]；查核 2026-12-01。以下分開記錄來源觀察、重跑與我們的提案。

| 面向 | 來源觀察 | 建議借用，而不照搬 |
|---|---|---|
| 玩家入口 | [`62-game.js`][rules] 的指揮官以射程覆蓋、敵人類型、搭配與預算評分；玩家操作後退出自動指揮。它不是 LLM。 | 把開場演出和接手點寫入場景劇本；原創冒險不必移植塔防評分器。 |
| 引擎與交付 | Three.js r170 負責渲染；自寫 JS 遊戲迴圈、規則、相機與輸入。 [`tools/build.py`][build] 依序組裝 JS，將引擎一併內嵌至 HTML。 | 小模組分開維護；離線單檔只是網頁交付選項，不是 Godot 的主開發架構。 |
| 地圖與美術 | [`30-layout.js`][layout] 從種子產生道路與塔位；[`10-gfx.js`][gfx] 程式生成紋理與幾何，[`50-rig.js`][rig] 用實例化部件組角色。不是 Sprite Forge 生成的角色圖集。 | 用清楚的地標和形狀引導人；角色 PNG 或 3D 模型依視角選擇，不硬套同一格式。 |
| 畫面 | [`20-post.js`][post] 的低解析度渲染、抖色、深度相關模糊與暗角，加上烽火的暖光，讓場景像小模型。 | 背景簡化、主角與操作重點保持清晰；不把全螢幕模糊當風格必要條件。 |
| 音訊 | [`80-audio.js`][audio] 以 Web Audio 合成音效、風火環境聲以及含鋼琴與定音鼓的程序配樂；收到手勢才解鎖。 | 用遊戲事件觸發音效，先做火焰、環境與命中；不使用音效來代替必需的可見回饋。 |
| 重拍 | [`tools/record.js`][record] 有固定步長錄製路徑；普通播放則走 [`90-main.js`][main] 的即時迴圈。 | 驗收固定輸入／時間點與視角；不假定固定 seed 就能在任意裝置重現每一幀。 |

## 實際重跑

在固定上游 checkout 根目錄（不是 newclear）用 Python 3.12.3 執行：

```sh
sha256sum index.html
python3 tools/build.py
sha256sum index.html
```

重建前後皆為 `6321873c387fd2844c6b4d310ecd321bbc5fea3c4f9887aea0acc5c8211ad40d`。用 Playwright 1.65.2、Chromium 159.0.8154.6 開 `file://…/index.html#seed=4&ff=20`，桌面 viewport 1024×768；監聽 `pageerror` 與 HTTP(S) 請求、等待 `window.__cw?.G?.B`，從 `__cw.G` 讀到 phase `play`、當前波 `2`、塔 `4`、剩餘生命 `20`，零頁面錯誤、零 HTTP(S) 請求。此場次取看了畫面，沒有實測接手、錄影重播、音訊聽感、手機、效能或其他瀏覽器；不把一則 smoke test 推論成跨端可用。

上游 [MIT][license]、Three.js [notice][three] 分開記錄。本 lab 只連結來源並分析行為，沒有重分發任何上游檔案。`glyph-crossing` 的個別採用及其 notices 不自動成為本 lab 的素材來源。

[src]: https://github.com/kevintngo/cinderwatch/tree/6640b81286df8b1fd2e5a745b48211c4a9323f83
[rules]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/src/62-game.js
[build]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/tools/build.py
[layout]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/src/30-layout.js
[gfx]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/src/10-gfx.js
[rig]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/src/50-rig.js
[post]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/src/20-post.js
[audio]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/src/80-audio.js
[record]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/tools/record.js
[main]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/src/90-main.js
[license]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/LICENSE
[three]: https://github.com/kevintngo/cinderwatch/blob/6640b81286df8b1fd2e5a745b48211c4a9323f83/vendor/LICENSE-three.txt
