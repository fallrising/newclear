# 石渡鎮：同一關卡，美術原版／新版（AC-06）

![同一鏡頭的原版和美術版：上為原版、下為美術版](../evidence/stoneford/art-pass/compare.png)

在 **Godot 4.5.1** 開啟 `stoneford/project.godot`，再開啟 `main.tscn` 並按 **F6**。預設新版，按 **V** 切換（維持本輪進度）；原本的 `A/D`／方向鍵、`Space`、`R`、`M`、`H` 不變。`R` 重置關卡但保留美術模式。

- **新版**：換入前一批的法師、守衛、史萊姆、旅店、城門、瞭望塔。都還是靜態圖；同一邏輯畫面中三個角色使用 48px 顯示格及足點錨定。守衛會巡邏、史萊姆仍會靠近，但沒有步態；法師用火球及命中光圈提供玩法回饋，暫無蓄力姿勢。想看原圖集動畫可按 V 回原版。
- **場景證據**：[原版全畫面](../evidence/stoneford/art-pass/original.png)｜[新版全畫面](../evidence/stoneford/art-pass/art.png)｜[新版火球飛行](../evidence/stoneford/art-pass/art-cast.png)｜[新版命中](../evidence/stoneford/art-pass/art-hit.png)｜[重置](../evidence/stoneford/art-pass/art-reset.png)。對照圖裁取同一鏡頭，兩張開場都在實際按 R 後約一秒抓圖；不是同一物理 tick 的像素差分。
- **素材來源**：基準 `fallrising/newclear@371a8ae47a413ffd1ffccc0cb92ff8322187a636`，新增六張 PNG 是 [`art/concepts/`](../art/concepts/) 中同名圖 byte-for-byte 快照（逐件 `cmp` 通過）。不改 AC-04 的 `content/mage.png` 或 `content/scene.json`；離線頁仍驗證的是原有共用素材包，未加第二套戰鬥／美術。

## 實際驗證

- **Godot 4.5.1 原生窗口**：Linux X11/Xvfb 960×540、Mesa llvmpipe、Dummy 音訊驅動。透過 XTest 送入 `M`、`V`、`R`、右方向鍵、`Space`、`R`；確認兩版畫面真的重繪，靜音時仍能走完接手、飛彈、命中、重置。截圖是實際正式場景，不是概念圖。未測實機聽感或性能。
- **固定重播**：從 `labs/gamecraft-study/stoneford/` 先 `godot --headless --editor --path . --import --quit`，再 `godot --headless --path . --script res://verify.gd`。同一套輸入在兩模式均為 `0/121/138/167`，切回不重置事件，原來的反向落空、靜音與混音證據均通過。依[共用內容重跑](portable-content.md)在離線 Chromium `159.0.8154.6` 比對 AC-04 的圖集／JSON SHA-256 與座標，全數不變。
- **獨立程式審查**：Claude Code 2.1.317／實際 `claude-sonnet-5-5`、medium，工具與 MCP 禁用，對程式 diff `ACCEPT`；審查未代跑。公開 PR 記錄實際 CI。

- **獨立視覺審查**：`agy 1.5.21 / gemini-4-neon-high` 實看原生 A/B 與飛彈截圖，`ACCEPT`（限整合）。新輪廓與門、旅店、塔可辨；旅店招牌太像孤立灰塊，橘色小火球經過門燈時對比不足，記為下一輪視覺問題，不是玩法判定問題。

## 當時決定的動畫優先序

後續已做第一輪，見[原生動態回饋](motion.md)。

1. **魔法師施法**：先做有區別的預備動作、法杖亮起、釋放；讓玩家看得出按鍵有被接收。只改演出，不改火球釋放 tick。
2. **史萊姆接觸與命中**：縮伸或短跳能讀出來勢，命中要先讓輪廓短暫變形，再消失；光圈保留以照顧靜音。
3. **守衛巡邏**：最後補步態、轉身和站定；屬環境演出，不應比施法與命中更亮。
