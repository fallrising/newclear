# 石渡鎮夜間守門：AC-03 實測

這是一幕 2D Godot 灰模，不是 Cinderwatch 的 3D 外觀或完整 RPG。內容是暖色門火與巡邏守衛、循路靠近的史萊姆、玩家接手魔法師以及一次命中。靜音仍有彈道、命中光圈與目標消失；守衛與遠景是預先安排的演出，路徑只有一條橫向走道。

| 原生 Godot 捕捉 | 可核對的事 |
|---|---|
| [自動開場](../evidence/stoneford/opening.png) | 巡邏、火把與來敵；玩家尚未操作 |
| [玩家接手](../evidence/stoneford/takeover.png) | 實際右方向鍵輸入後，控制狀態改為玩家 |
| [命中](../evidence/stoneford/hit.png) | 實際空白鍵施放擊中後出現光圈與安全狀態 |
| [無 HUD 開場](../evidence/stoneford/no-hud.png) → [無 HUD 命中](../evidence/stoneford/no-hud-hit.png) | 同構圖、靜音仍可辨主角、門、路、史萊姆及命中變化；由主控看過截圖，不代表玩家初見或美術驗收 |

## 重跑

從 `labs/gamecraft-study/stoneford/`，以 Godot `4.5.1.stable.official.f62fdbde1`（[官方 release](https://github.com/godotengine/godot/releases/tag/4.5.1-stable)）執行：

```sh
godot --headless --editor --path . --import --quit
godot --headless --path . --script res://verify.gd
godot --path . res://main.tscn
```

- **固定輸入**：真 Godot 實例載入正式場景，逐 tick 用同一個遊戲入口餵命令（seed 1302、60 Hz），兩次都在 `0 / 121 / 138 / 167` 出現 `scene.open / input.takeover / spell.released / target.hit`。反向發射落空並回收；重置回自動，靜音重播事件相同且不派發音效。Master bus 捕捉到非零施法 PCM，峰值約 0.275。這個測試直接餵逐 tick 命令，原生鍵盤另外驗證。
- **原生窗口**：Linux/X11，Xvfb 960×540，Godot Compatibility / Mesa llvmpipe（軟體渲染）。`M` 靜音、`R` 重置、右方向鍵接手、`Space` 命中、再 `R`；`H` 隱藏 HUD 後重跑。捕捉的是正式場景實際畫面。鍵盤以 XTest 送進窗口，兩輪事件順序一致；牆鐘輸入沒有宣稱逐 tick 相同。圖形驅動發出 V-Sync 不支援警告，未做 GPU 表現或真人試玩；Dummy 音訊下驗證混音與派發，未由真人聆聽。
- **素材追溯**：唯一外部於子專案的素材是同 repo 既有 [Pixelorama 原創圖集](../../pixelorama-class-showcase/assets/raw-export/mage.png)，以 MIT 沿用；子專案用同 bytes 的快照（SHA-256 `ae07af2759757e91dc0e072c741c698762f33aee33ab44ed8b6ebdf17cbffedc`），不另改原稿。角色取圖集待機及蓄力影格，獨立繪製玩法彈道；場景其餘美術及風火、施法、命中的 PCM 皆本 lab 程式生成，未使用 Cinderwatch 資產或付費媒體。
- **候選來源**：基準 `fallrising/newclear@98defb4db873be286f0862af297c92b04fabc4df`；官方 Linux x86-64 Godot 下載 SHA-256 `02ec53d1cc7dbb9cc6355393c61b9ab43d1244751a124f10248a4802830788cd`。未在 Godot 其他版本、其他作業系統或手機驗證。
- **獨立程式審查**：Claude Code 2.1.317／實際 `claude-sonnet-5-5`、medium，一次、外部 timeout 105 秒，無工具或 MCP；`ACCEPT`，無阻擋。只讀候選程式，不代跑、未看截圖。畫面是工程灰模，不在本輪定美術方向；未派外部美術角色。

後續 AC-04 已驗證[離線頁讀取同一內容包](portable-content.md)，沒有在網頁移植玩法。
