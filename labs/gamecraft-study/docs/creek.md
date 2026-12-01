# 石渡鎮 → 溪谷森林（AC-08）

![原生 Godot：上左城門、上右過橋、下方對岸](../evidence/stoneford/creek/journey.png)

用 Godot 4.5.1 開 `stoneford/project.godot`，開啟 `main.tscn` 並按 F6（這是守門原型的溪谷流程；新章節開專案直接按 F5）：

1. 在石渡鎮按左右鍵接手，按 **Space** 擊中史萊姆。
2. 守門成功後往右走到發亮的地面標記，按 **E** 進入溪谷森林。未命中或離標記太遠都不會轉場。
3. 用 **WASD／方向鍵**沿路穿過石橋，到右上角 **FAR BANK** 路標。水流、林緣、橋欄和地圖邊界會擋路；下橋時沿橋面中間走。
4. 走回西側入口按 **E**，會回到已守住的石渡鎮。再進溪谷會重新開始該次步行；在任一區按 **R** 會整局回到初始開場。

這一輪只有一段新步行區，**沒有新敵人、第三區或 Web 玩法**。`M`、`H` 照常切換；`V` 是石渡鎮美術原版／新版對照，不改溪谷畫面。

## 內容與實測

- **來源**：`fallrising/newclear@cbcd544dc60a01c8e9bf66384f56d4927b870b03`。`stoneford/content/creek.json` 的 14×7 格網與 `art/concepts/manifest.json` 溪谷草圖逐列資料相同（獨立比對通過）。正式場景實作 32px 格、行走碰撞和終點；它仍不是整批五區的可走地圖。Godot 打包未驗，若匯出須包含原始 `.json`。
- **固定驗收**（cwd `labs/gamecraft-study/stoneford/`）：Godot `4.5.1.stable.official.f62fdbde1` 匯入後跑 `godot --headless --path . --script res://verify_creek.gd`。正式狀態與移動入口驗證：未守住與離門太遠時不開門、出生點、地圖邊界、無橋岸邊、橋欄、跨橋抵達、中途不能返回、回到原守門狀態、重進與整局重置。輸入用固定步進及合成鍵事件，不冒充鍵盤整合。
- **真窗口**：Linux X11/Xvfb，960×540、Mesa llvmpipe、Dummy 音訊；XTest 真鍵盤走完守門、進入、過橋、抵達、返回、再進溪谷按 R 回開場。初次實跑回程走到橋口時卡在過窄的對齊帶，修正為較寬、與橋欄對齊的橋面再完整重跑。見[開門](../evidence/stoneford/creek/gate-open.png)、[入口](../evidence/stoneford/creek/entrance.png)、[走橋](../evidence/stoneford/creek/bridge.png)、[抵達](../evidence/stoneford/creek/far-bank.png)、[返回](../evidence/stoneford/creek/return.png)、[重置](../evidence/stoneford/creek/reset.png)。不是真人可用性、效能或裝置聽感驗收。
- **回歸**：`verify.gd` 兩種城鎮美術的事件維持 `0/121/138/167`；音訊與反向落空通過。以 [共用內容檢查](portable-content.md)重跑 Godot 和 Chromium `159.0.8154.6`，原本 AC-04 PNG／JSON 與座標不變。溪谷格網目前只由 Godot 消費。
- **獨立程式審查**：Claude Code 2.1.317／實際 `claude-sonnet-5-5`、medium，禁用工具及 MCP；完整請求首次超時，重送限定轉場與碰撞，`ACCEPT`。主控再驗較寬橋面、完整原生回程；候選乾淨匯入後用錯誤格網驗證啟動回傳 1、不洩漏節點。審查未代跑。
- **獨立視覺審查**：`agy 1.5.21 / gemini-4-neon-high` 實看城門、橋、對岸組圖，`ACCEPT`（可玩初版）；城門提示、橋面對水流與對岸路標可辨。待打磨：對岸文字需增加底色，與角色帽子的空間不足；既有城鎮 HUD 遮到月亮。
