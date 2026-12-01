# 石渡鎮：Godot 與瀏覽器共用內容（AC-04）

唯一來源是 [`stoneford/content/scene.json`](../stoneford/content/scene.json) 與同目錄的 `mage.png`。Godot 將出生點套到角色初始位置與走道、將城門與守衛定位，以錨點與影格資料繪製角色。Canvas 用同一批原始 bytes 畫待機、施法姿勢與兩個標記，不重作 Godot 遠景、規則或音訊。兩個 runtime 使用 480×270 邏輯畫面（左上為原點、y 向下），以圖集內腳底錨點對齊場景位置；換算到繪製像素為 `round(anchor × render_size / frame_size)`。v1 只支援這個單列 `mage.png`，不是任意貼圖載入器或通用地圖格式。

## 本機重跑

工作目錄 `labs/gamecraft-study/stoneford/`。驗證環境：Godot `4.5.1.stable.official.f62fdbde1`、Python 3.12.3、Playwright Chromium `159.0.8154.6`。瀏覽器測試需 Python Playwright 套件及本機 Chromium（`python3 -m playwright install chromium`）。建置工具僅依賴 Python 標準庫。

```sh
godot --headless --editor --path . --import --quit
godot --headless --path . --script res://verify.gd
godot --headless --path . --script res://verify_content.gd > /tmp/stoneford-pack.log
python3 web/build.py --output /tmp/stoneford.html
python3 web/check_browser.py /tmp/stoneford.html --godot-report /tmp/stoneford-pack.log
```

直接開啟產出的單檔 HTML，可在完全離線時切換待機與施法姿勢。它不是 Godot Web 匯出。原生打包未做；若另行匯出 Godot，須在匯出篩選包含原始 `.json`（目前驗證的是專案路徑）。

## 驗證記錄

- **執行期**：真 Godot 場景與離線 `file://` Chromium 比對相同 `scene.json`／實際 `drawImage` 圖集來源 SHA-256：`6ff0da7926d07310e0e8c9b5e97f5eb683aa5a8ec7ff3959739e7c0b1a40d00a`、`ae07af2759757e91dc0e072c741c698762f33aee33ab44ed8b6ebdf17cbffedc`。出生點 `(118,164)`、城門 `(240,147)`、繪製錨點 `(19,34)` 均通過。驗證實際 Canvas 影格呼叫與兩個標記像素；沒有 HTTP(S) 請求或頁面錯誤。[Chromium 實際截圖](../evidence/stoneford/browser-materials.png)。
- **共同資料改動**：在獨立暫存副本只改 JSON，出生點 `(130,166)`、城門 `(260,152)`、繪製錨點 `(16,32)`；重建後兩端新值與雜湊比對均通過。未提交這組測試資料。
- **AC-03 回歸**：真 Godot 場景用既有固定輸入，兩輪維持事件 ticks `0/121/138/167`，靜音、重置、反打落空、施法音訊匯流排通過；未重做真人試玩、裝置聽感或跨 OS 測試。
- **來源與審查**：基準 `fallrising/newclear@1c93d8f81b579f518d24795f3467903c01d98ec7`，圖集來源見[原生實測](stoneford.md)。獨立靜態程式審查：Claude Code 2.1.317／實際 `claude-sonnet-5-5`、medium，工具與 MCP 禁用，`ACCEPT`，無合併阻擋；另補自動雜湊比對、建置佔位檢查與測試清理，由主控重跑。非美術驗收。
