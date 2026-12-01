# 石渡鎮：施法、命中、巡邏（AC-07）

[看原生視窗錄成的靜音 GIF](../evidence/stoneford/motion/motion.gif) ｜ [同一輪的關鍵畫面](../evidence/stoneford/motion/sequence.png)

新版預設開啟。Godot 4.5.1 開 `stoneford/project.godot` → 開啟 `main.tscn` 並按 F6 → `A/D` 或方向鍵接手 → `Space` → `R` 重置；`M` 靜音，`V` 比較原版，可在途中切換。

- **法師**：抬杖與亮點從施法被接受的**同一 tick**開始，接著轉成伸杖釋放和收杖；沒有新增一段會延後發射的蓄力時間。火球仍從原本的位置出發，短暫閃線把杖尖和火球連起來；青色外緣和尾跡讓它經過暖黃門燈時較容易看見。
- **史萊姆**：行進會升降和縮伸，命中短暫壓扁、淡出，再留光圈與亮粒子。特效不擴張判定範圍。
- **守衛**：兩張不同跨距的步態，加入靴緣亮點與上下起伏，依既有巡邏方向鏡射，折返前後回站姿。步態優先度低於施法與命中；不是完整行走動畫組。

## 來源與重建

基準 `fallrising/newclear@8755710269501b2ae41d4d0d6257843726af32b7`。動作圖集 `stoneford/content/art-pass/motion.png` 是既有 `art/build.py` 造型延伸，不改原始靜態圖和瀏覽器內容包。前 3 格是法師抬杖、伸杖、收杖，後 2 格是守衛步態，每格 64×64。從 `labs/gamecraft-study/` 用 Python 3.12.3／Pillow 13.0.0 執行：

```sh
python3 art/check.py
python3 art/build_motion.py --output /tmp/stoneford-motion.png
cmp /tmp/stoneford-motion.png stoneford/content/art-pass/motion.png
```

## 驗證與限制

- **原生實跑**：Godot 4.5.1、X11/Xvfb 960×540、Mesa llvmpipe。真實窗口以 XTest 按 `M`、`R`、右方向鍵、`Space`、`R`，記到開場、接手、施放、命中、再次開場；GIF 約 30fps，原視窗縮到 480×270，沒有補畫特效。關鍵畫面是同一段實跑裁切；沒有裝置聽感、性能或真人遊玩驗收。
- **回歸**：從 `stoneford/` 依[原生測試](stoneford.md)跑 `verify.gd`；兩個模式事件為 `0/121/138/167`，反向落空、靜音、重置與原有混音通過。依[內容包檢查](portable-content.md)重跑 Godot/Chromium 159.0.8154.6，原始 PNG 與 JSON 雜湊和座標不變；不宣稱新動作已移植網頁。
- **獨立程式審查**：Claude Code 2.1.317／實際 `claude-sonnet-5-5`、medium，工具和 MCP 禁用，針對 runtime 與造型 diff 初審／複審皆 `ACCEPT`；由主控確認資產重建與實跑。
- **獨立視覺審查**：`agy 1.5.21 / gemini-4-neon-high` 檢視實際關鍵畫面。初審 `REWORK`（守衛兩步難辨、法杖閃光與火球不連貫）；加入靴緣、身體起伏與首四 tick 的發射閃線，從原生視窗重擷取，複審 `ACCEPT`，確認步態、發射連接與受擊可辨。
