# 〈溪林失蹤者〉：第一個可玩章節（AC-09）

![原生 Godot：戰鬥、抉擇與兩種回鎮結果](../evidence/stoneford/missing-scout/chapter.png)

## 開始玩（不劇透）

用 **Godot 4.5.1** 打開 `labs/gamecraft-study/stoneford/project.godot`，按 **F5**。開場即由玩家控制，不需要等自動表演。鍵盤用方向鍵或 WASD；提示出現時按 `E` 行動，按住 `Space` 施法；`M` 靜音。戰敗後畫面會提示 `R` 重試。原「夜間守門」另開 `main.tscn` 後按 F6，不是這章的前置。

## 實作範圍（劇透）

- **有開始與結尾**：在石渡鎮找渡船人接委託，走到城門，跨既有溪谷石橋，打倒施咒敵人、找見斥候，再回鎮回報。玩家自己移動；站著按住施法仍會敗。青色外圈表示施法範圍及視線成立，紅色圈預告即將受擊。生命值是三格。失敗後回到最近的遭遇；選擇不會被重試洗掉。
- **救斥候**：斥候會沿玩家軌跡跟上，危險圈追斥候；停在圈中會失敗。把人帶到西側入口再按 E。回鎮可見斥候本人，但失去路線圖。
- **追敵**：南岔道的敵人施咒比前一隻快、圈更大；必須打倒才能取回路線圖。回鎮帶回圖，但斥候沒有回來。兩個結局互斥；不只是換台詞。
- 不新增區域、職業、正式美術、Web 玩法或存檔。重試點僅在當次遊戲記憶體內；不以拖長流程達到特定分鐘數。

## 技術證據

- **來源**：`fallrising/newclear@161e22e57fab1bec890623afc52c9128e581c3ea`。瀏覽器素材契約、舊守門場景及溪谷格網保留；章節共用 `Creek` 的地形渲染與 `CreekRoute` 的移動碰撞。斥候與渡船人圖是同 repo `art/concepts/actors/` 的逐位元快照。
- **Godot 4.5.1**（cwd `labs/gamecraft-study/stoneford/`）：`godot --headless --editor --path . --import --quit`，再執行 `godot --headless --path . --script res://verify_chapter.gd`。從正式章節餵固定輸入驗證不能隔空接委託／選擇、滿血站樁也會輸、重試、護送失敗並保留選擇、兩路通關、兩結局回報及新一輪清除狀態。驗證走正式狀態與輸入接點，不重寫玩法。
- **原生畫面與整合**：Linux X11/Xvfb、960×540、Mesa llvmpipe、Dummy 音訊，從正常專案入口送 XTest 鍵盤、讀實際畫面，兩輪走完委託、跨橋、戰鬥、救人／追敵及回報；亦實際戰敗、按 R 重試。原圖：[開場](../evidence/stoneford/missing-scout/opening.png)、[戰敗](../evidence/stoneford/missing-scout/defeat.png)、[戰鬥](../evidence/stoneford/missing-scout/duel.png)、[抉擇](../evidence/stoneford/missing-scout/choice.png)、[追戰](../evidence/stoneford/missing-scout/pursuit.png)、[救人結局](../evidence/stoneford/missing-scout/rescued.png)、[取得圖結局](../evidence/stoneford/missing-scout/intel.png)。這是鍵盤整合，不是人類試玩、聽感或平台兼容驗收。
- **回歸**：`verify.gd`、`verify_creek.gd` 原型重播和往返，以及 [Godot／Chromium 共用素材](portable-content.md) 原圖集與標記均保留；舊場景可直接執行。
- **獨立程式審查**：Claude Code／實際 `claude-sonnet-5-5`、medium，禁用工具與 MCP，檢視章節狀態、分流、敗北／重試及鍵盤接點，`ACCEPT`；不是代跑、也不是遊戲性驗收。
- **獨立視覺審查**：`agy 1.5.21 / gemini-4-neon-high` 檢視原生戰鬥、抉擇與兩結局組圖，`ACCEPT`（可交盲測）；辨得危險圈、施法目標和兩結局。待盲測留意：玩家站上斥候時可能遮住角色，辨識主要靠對話。

## 盲測停線（尚未執行）

找五位沒參與的人，只給「開始玩」的第一段，不提供路線、不提示躲法與哪條支線好。記錄：能否自行通關、能否用自己的話說明取捨、是否主動想試另一條路，以及第一個卡點。未取得結果前不擴圖或做第二職業。先修阻斷問題再換一批人；若多數還是走不完、說不出取捨或不想重玩，調戰鬥與選擇，不靠加內容補數量。
