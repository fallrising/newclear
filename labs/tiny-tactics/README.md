# Tiny Tactics · 微型戰棋

在桌面瀏覽器指揮一支小隊，觀察對方陣形，守住五回合。[成功契約](SUCCESS.md) · [任務與驗收紀錄](docs/tasks/BOARD.md)

## 從乾淨 checkout 啟動

需要 Node.js 24、npm、Python 3 和桌面 Chrome。從 repo 根目錄執行以下命令。安裝套件需要網路，之後遊戲與素材均由本機提供。

```sh
cd labs/tiny-tactics
npm ci
npm start
```

打開 <http://127.0.0.1:4173/>。按 **新遊戲**，先花 3 金招募岩盾衛士，點衛士所在的備戰格，再點左側 **C2**。花 2 金招募風羽斥候，用同樣方式放在 **A2**，按 **開始戰鬥**。再玩時可將兩者的位置對調，比較首回合結果。按 Ctrl-C 停止本機伺服器。

## 排陣與結算

- 左半場 A–C 欄可部署，右半場 D–F 欄可查看敵軍。點一名我方單位，再點棋格或備戰格即可移動。兩格都有單位時交換位置。再次點選同一單位可取消。
- 選取或移動已上場的我方單位，棋盤會畫出開場瞄準關係。深綠實線及 ◎ 標出我方目標，磚紅虛線及 ◇ 標出會瞄準它的敵人。資訊欄列出座標，角色陣亡後戰鬥會重新選敵。
- 三格商店每回合補貨，每格限購一次。六格備戰區中的單位留在後方。開戰時鎖定招募與佈陣。
- 雙方站在原格，每 100 毫秒推進一次。攻擊最近敵人，同曼哈頓距離取最小 ID。同一刻的攻擊一起結算。空陣敗北，雙方皆空、同時全滅或 60 秒仍有雙方存活時平手。
- 開局 10 生命、6 金。每回合 +5 金，敗北失去 2 點生命，平手失去 1 點。棋子下回合滿血復員。生命歸零立即整局失敗，撐過第五回合即整局勝利。一般回合結算可選「下一回合」或「重新開局」，整局結束後按「再玩一局」。
- 兵種、商店、關卡和敵陣在 [config.ts](src/config.ts)。預設 seed 為 0，固定購買順序與部署位置可重播。

| 兵種 | 價格 | 生命 | 單次傷害 | 攻擊間隔 |
| --- | ---: | ---: | ---: | ---: |
| 岩盾衛士 | 3 | 30 | 4 | 1.2 秒 |
| 風羽斥候 | 2 | 13 | 3 | 0.6 秒 |
| 星火術士 | 4 | 15 | 8 | 1.3 秒 |

## 重現驗收

從本元件執行。瀏覽器測試會自行啟動伺服器，先停止使用 4173 埠的開發伺服器。

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:browser
```

Chrome 使用真實 WebGL 畫面與可見按鈕。測試產生 `evidence/prepare.png`、`battle.png`、`result.png`、`ending.png` 與 `playthrough.json`，另測模型與貼圖遺失時能否繼續部署、戰鬥及結算。遊戲平衡與趣味仍待真人試玩。

## 美術來源

[Kenney Mini Characters 1.0](https://kenney.nl/assets/mini-characters) 採 CC0，隨附[原包授權文字](assets/LICENSE.txt)。本版只使用三個 GLB（male-a、female-b、female-e）及共用 colormap。檔案取自[收錄同版的公開副本](https://github.com/mengfoong-dev/codex-candidate-assesment-system/tree/main/apps/incident-room/assets/third_party/kenney-mini-characters)。棋格、地景、盾牌、羽冠及法杖由程式建立；商店肖像從同一個本機模型渲染。載入失敗時以兵種專屬配件與幾何棋子替代。
