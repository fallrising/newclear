# ASCII MMO Seed：browser glyph RPG 研究與設計

[成功契約](SUCCESS.md) · [設計圖](SDD.md) · [研究整理](docs/research.md) · [任務板](docs/tasks/BOARD.md)

本 lab 先把「browser 或 terminal 裡，用 ASCII / glyph / text-mode 呈現一個多人持久 RPG 世界」收斂為一個 local-only 的 browser glyph RPG seed。第一階段只做研究與設計文件，不宣稱已交付完整 MMO、公開服務或多人 3D。

## 目標

建立一個可後續 prototype 的最小方向：

- browser 裡的 ASCII/glyph tile persistent RPG world。
- 2–8 人的小地圖共同世界。
- 採集、打怪、聊天、背包、營火 craft potion。
- SQLite 持久化、token resume、command idempotency、重啟恢復。
- 只綁 loopback/local-only；不 public deploy。

## 建議技術棧

沿用 `labs/glyph-commons/` 已驗證的路線，但本 lab 目前只記錄設計：

```text
Node.js 24 LTS
TypeScript
ws
SQLite via node:sqlite；若後續證明需要，再評估 better-sqlite3
browser frontend
CSS/DOM glyph grid first；Canvas renderer later if needed
```

## 最小 playable loop 草案

1. 玩家 join，出生在村口。
2. 看到其他玩家與小地圖。
3. 採草藥、木材或石材。
4. 攻擊 slime，取得 slime gel。
5. 回營火 craft potion。
6. say 聊天留下短訊息。
7. 重啟 server 後角色、背包與世界仍保持。

## 非目標

- 不做完整 MMO infra。
- 不做 public service 或外網部署。
- 不做 3D engine 或 asset-heavy game。
- 不接 A runtime 入口。
- 不搬入 OpenMMO / Zircon 外部程式碼或素材。
- 不移動 `usable/glyph-commons/v0.1.0`。

## 目前實作

已開始第一個 prototype slice：

- `src/protocol.ts`：版本化 command/snapshot 與 world state 型別。
- `src/world.ts`：純世界規則，含 join/spawn、move、gather、attack slime、craft potion、say。
- `src/db.ts`：SQLite transaction layer，含 room 初始化、joinId hash、token resume、command idempotency、world persistence。
- `src/server.ts`：loopback-only HTTP + WebSocket server，含 join/resume/cmd/snapshot、admin snapshot/reset、static browser panel serving。
- `public/panel-a.html`、`public/panel-b.html`、`public/client.js`、`public/style.css`：樸素 browser glyph panel，可 join/resume、移動、採集、攻擊 slime、craft potion、聊天。
- `scripts/browser-two-context.mjs`：headless Chrome 兩 browser context evidence，保存 transcript 摘要與截圖。
- `test/world.test.ts`：6 個 Node test 覆蓋 deterministic snapshot、blocked/out-of-range、resource one-shot gather、slime kill/drop、campfire potion crafting、chat normalization/history。
- `test/db.test.ts`：4 個 SQLite tests 覆蓋 stable joinId、8-seat room cap、command replay/ID_CONFLICT、file DB restart recovery。
- `test/ws-e2e.test.ts`：6 個 WS/HTTP tests 覆蓋 join broadcast、resume/replay、unauthenticated reject、bad version、static panel assets、admin reset/snapshot、non-loopback host refusal。

執行：

```bash
cd labs/ascii-mmo-seed
npm install
npm run build
npm test
```

已以 local-only prototype 凍結結案，無 usable tag。[P3 結案與獨立方向審查](docs/closeout.md)：乾淨目錄 Node v24.22.3、`npm ci`、build、29/29 tests、雙端同步與 crash/recovery 均通過。真人合作價值仍未驗證。

## 本機操作

啟動本機 panel：

```bash
cd labs/ascii-mmo-seed
PATH=/Users/ckc/.nvm/versions/node/v24.22.3/bin:$PATH npm start
```

開啟：

- http://127.0.0.1:8788/panel-a.html
- http://127.0.0.1:8788/panel-b.html

Browser evidence：

- `docs/evidence/browser-two-context.json`
- `docs/screenshots/01-two-joined-panel-a.png`
- `docs/screenshots/02-two-joined-panel-b.png`
- `docs/screenshots/03-potion-crafted-panel-a.png`
- `docs/screenshots/04-potion-crafted-panel-b.png`

Recovery evidence：

- `docs/evidence/recovery-transcript.json`

`recovery-transcript` 會用 `ASCII_MMO_FAIL_AFTER_CMD_ID` 在 DB command commit 後、ack/broadcast 前 `SIGKILL` server；重啟後用 token resume，重送同一 command 回原 ack/rev，同 id 不同 payload 回 `ID_CONFLICT`，snapshot rev 不增加。

本輪補上非法配方、攻擊缺少 targetId 的 WS 拒絕測試（共 17 tests pass）。開發中只做 agent 玩家試驗；[真人盲測計畫](docs/product-review.md) 留到開發結束後。

### 初次入隊（P2 探索）

`node scripts/first-party.mjs`：build 後 opt-in，Chrome 兩 context 於全新本機房間，兩席同 provider `opencode-go`、模型分別 DeepSeek V4.1 Flash / GLM 5.3 Flash。腳本 Join、輪流傳遞可見面板文字及允許的控制項語法；不分派採草或戰鬥角色。模型決定移動、發話、選目標與互動，每輪最多 6 個操作，兩席合計最多 8 輪。`turn-limit` 是有界觀察結束，不是達成目標；`potion` 也只表示有人取得藥水，不表示兩人都貢獻。新版本以相同 cmd ID 的 ack/reject 核對行動。三次結果與第一個卡點見[任務板](docs/tasks/BOARD.md)。

### 只驗證返程（P1）

Node 24 build 後執行 `node scripts/agent-forage.mjs --return deepseek`（本機 Chrome、opt-in 推理）。腳本用按鈕走完去程、採石、開啟回營方位，在 `(18,11)` 交棒；模型只能移動或換藥。抵達時中止未執行的批次，重新呈現 `◆1 → ✚1［以石換藥］` 和背包，讓模型再決定。每次最多七回合。首次[兩回合返程](docs/evidence/agent-return-deepseek-2026-11-30T18-09-44.868Z.json)在同一批次換藥，不能證明模型看到抵達提示；審查後的[四回合試玩](docs/evidence/agent-return-deepseek-2026-11-30T18-11-15.669Z.json)獨立記錄抵達畫面與換藥決策。這是有指定目標的操作證據，不是羅盤改善成功率的對照實驗。

### 目前試玩模型與紀錄

採集工具的 `deepseek` 和雙人 relay 的 scout 均使用 `pi --provider opencode-go --model deepseek-v4.1-flash`；`go`／gatherer 仍是同供應商的 `glm-5.3-flash`。兩者不是跨 provider 對照。新報告使用帶時間戳的檔名，舊的固定路徑是歷史證據；`--home-replay` 仍讀舊路線，不呼叫模型。

開啟回營方位時，營火格保留 ▲、加上金色內框與「回營目的地」提示。此次[腳本重播](docs/evidence/scripted-home-replay-2026-11-30T17-56-06.024Z.json)驗證標記切換；[新模型返營試玩](docs/evidence/agent-home-deepseek-2026-11-30T17-58-35.130Z.json)第二回合 CLI 逾時，未到返程；[雙人 relay](docs/evidence/agent-relay-2026-11-30T17-59-02.854Z.json)使用新 scout 成功。

### 回營方位：只切換羅盤，不切換目標

兩面板的「▲ 回營方位」可在採集／戰鬥目標與營火之間切換方位顯示。這是頁面內的開關；不發遊戲命令、不自動移動，重整後回到目標模式。對角不是抵達，仍需走到營火旁。

`node scripts/agent-forage.mjs --home-replay deepseek`：無模型推理，以之前採石任務的動作做瀏覽器回歸。[重播](docs/evidence/scripted-home-replay.json)通過；採石後在 rev 28 來回切換，維持 herb-1 選取，WebSocket.send 次數 0；最後正常換藥。另可 opt-in `--home deepseek`：由腳本切換顯示、模型決定走法。本輪兩次 DeepSeek、一次 Cursor 都在切換前 CLI 逾時，不是模型成功使用回營方位的證據。

### 營火補給：以石換藥

採得 `stone-1` 後，把石材帶回 `▲` 旁按「以石換藥」：背包少一石、多一瓶藥，不會直接補血，也不消耗草藥或凝膠。這是一趟不必打怪的補給路線，不是市場；`rest` 不會重生石材。原本可重複的草藥配方不變。

`node scripts/agent-forage.mjs --supply deepseek`（build 後、opt-in）：腳本指定任務與採石目標，模型看棋盤、背包和按鈕狀態選擇往返路線與操作。[實測](docs/evidence/agent-supply-deepseek.json)：7 回合，回到 `(7,10)`，rev 51、石材 0、藥水 1。離線 WS 測試另驗證以同 ID 重送不重複結算。

### 看方位找石頭

兩個面板的方位欄都跟隨目前選取的資源或怪物。例如 `stone-1 | 東 14 · 南 1 | 格距 15` 表示兩軸座標差，不是可通行路線；遇水仍要看圖繞行。進入互動範圍會標示可採集或可攻擊。這是本機 HUD，不改世界規則。

`node scripts/agent-forage.mjs --stone deepseek`（build 後，需本機 Chrome、模型 CLI）：腳本選定石頭，模型讀取可見地圖和方位，自選移動與採集動作，最多六回合。最終版實測一次 [CLI timeout](docs/evidence/agent-stone-deepseek-timeout.json)，一次[完成採石](docs/evidence/agent-stone-deepseek.json)。不是自動尋路，也不是人類易用性測試。

### 查無回執：選擇重試或捨棄

兩個面板都有 `[!]` 本機郵袋。只有 Resume 查詢回報未知時才顯示原交付編號、收件人及數量。重試只發原封包，仍需當下在可交付範圍；捨棄只刪本機待確認紀錄，不會撤銷伺服器上的操作。同一角色的新連線會取代舊連線。若未處理 pending 就選 Join 而不是 Resume，會先詢問是否捨棄紀錄。

`node scripts/agent-relay.mjs --missing`（需 build、Chrome 和模型，環境同下）：agent 採集並選擇交付，測試端在瀏覽器 native WS 發送前截斷命令，重新整理、Resume，再由測試依序點選兩種結果。[證據](docs/evidence/agent-missing.json)：捨棄零封包、A/B 草藥 0/1；另一筆重試一個與原 ID/payload 完全相同的封包、A/B 草藥 1/0。不是對已提交交付做退款。

### 交付成功、回覆遺失時怎麼辦？

仍用原面板按 Resume。對於本機保留但未收到 ack 的 `giveHerb`，面板用 `checkDelivery` 查回執，不重新交付。查詢限目前 WS session 的房間、角色、原命令 ID 與 payload；成功顯示隊友及原提交版本並清掉待確認命令。查無紀錄則顯示未知、保留 pending，不猜測已送達。

選跑 `node scripts/agent-relay.mjs --lost-ack`：agent 完成採集與交付後，測試服務在提交後切斷交付者 WS，收件者仍在線。重新整理並 Resume 後，驗證面板顯示實際收據、A/B 背包為 1/0，沒有額外 rev。[證據](docs/evidence/agent-lost-ack.json)；[首次執行](docs/evidence/agent-lost-ack-first-attempt.json) 因測試端等待錯誤的狀態字串逾時，並非資料遺失證據。這是 sender 斷線，不是整個 server 重啟。

### 中途暫離再回隊

「暫離」關閉自己的 WS，不退席、不重置世界。離線時遊戲控制不可用；同一個 browser profile 與面板可在重新整理後按 Resume，以原 token 取回角色和房間的最新快照。沒有保存 token 時不會把 Resume 當作 Join。

選跑 `node scripts/agent-relay.mjs --rejoin`（需 build、本機 Chrome 與兩個已登入的 Pi provider）。[實測紀錄](docs/evidence/agent-rejoin.json)：B 採藥後由測試點暫離，A 留在線上發話；B 重新整理並 Resume 後仍是 p2，保持原位置與一份藥草，補到離線時的訊息。雙 agent 隨後交付與製藥、兩端 rev 32 一致。這是同一服務持續運行下的玩家斷線測試，不是 server crash 測試。

### 第二趟冒險：營火休整，不重置房間

活著的玩家在營火旁按「營火休整」後，只有 `herb-1` 和 `slime-1` 會在原格恢復（slime HP 3）。必須藥草已耗盡、slime 已死亡，且兩格都沒有玩家。不是定時再生：離線、重開 DB 或回營火本身都不觸發。休整不治療、不清空背包或聊天；兩個更新與命令收據同交易，只增加一次 rev。

選跑 `node scripts/agent-relay.mjs --second`：不離開原房或重開瀏覽器，兩組完整採集→交付→打怪→製藥→喝藥行程之間，由測試點一次正常休整按鈕。[成功紀錄](docs/evidence/agent-second.json)：首輪 rev 33、休整 rev 34、第二輪 rev 63。[首次](docs/evidence/agent-second-first-attempt.json)卡在第二輪採集，[第二次](docs/evidence/agent-second-second-attempt.json)交付計畫含非法動作；保留失敗紀錄。加入畫面既有的鄰接提示與動作格式回饋後通過；不是對模型成功率的估計。

### 使用藥水：讓合作成品回到戰鬥循環

兩個面板都能喝藥：活著且受傷時消耗本人 1 瓶，回復最多 3 HP（上限 10），不限制位置。服務端決定效果；未持有、滿血或已死亡都不改世界。喝藥與其他命令共用 SQLite 交易和命令去重，重送同 ID 不會再回血或扣藥。

選跑 `node scripts/agent-relay.mjs --drink`（需 build，會呼叫模型，環境同下段）。[本次雙人實測](docs/evidence/agent-drink.json)：交付、製藥後，A 從面板看到 HP 9、藥水 1 並選喝藥；結果 HP 10、藥水 0，雙端 rev 33 一致。

### 雙人合作製藥：從指定目標到成品

在下述 headless 環境用 `node scripts/agent-relay.mjs --potion` 選跑（需 build，會呼叫付費模型）。沿用同一局與兩個獨立 browser contexts：B 採集並交付，之後由 A 看格子 tooltip 和面板上的 HP／背包，規劃攻擊、回營火和製作。模型只點一般遊戲控制，不取得測試端的驗收 snapshot，不使用固定路線。製作者最多 8 輪、每輪最多 8 個動作。

[第一次](docs/evidence/agent-potion-first-attempt.json) 採集者給出不在白名單的動作。現改成整份計畫不執行，在原輪數上限內重新觀察。[完成紀錄](docs/evidence/agent-potion.json)：A 擊倒一隻 slime、消耗收到的藥草及凝膠，製出一瓶藥水；A/B 快照在 rev 32 完全一致。這驗證指定分工能走到成品，不評估真人是否喜歡玩法。

### 雙人交付藥草

採集者可以在同格或四鄰選擇同房隊友，交付一份藥草。`giveHerb` 只接收 `targetId`；兩份背包與 command receipt 在同一筆 SQLite transaction 提交。不做通用交易、市集或任意數量轉帳。

選跑 `node scripts/agent-relay.mjs --handoff`（環境與費用同下段）：B 採集後由模型自行走回 A 旁並點交付。[初次嘗試](docs/evidence/agent-handoff-first-attempt.json) 因模型輸出不是合法 JSON 而停止；[重跑紀錄](docs/evidence/agent-handoff.json) 雙端在 `rev=13` 一致，A/B 藥草數為 1/0。瀏覽器驗收到交付為止；另由 `test/handoff.test.ts` 驗證重開 SQLite 後重送不重複結算、拒絕無效交付，以及 A 用收到的藥草和自己的 slime gel 製藥。

### 雙 agent 同房：偵察與採集

產品決策：先讓玩家看得到隊友的訊息，不新增職業或擴地圖。兩個面板從 server snapshot 以純文字呈現隊伍通訊，不必翻 debug log。開發期只用 agent 試玩。

選跑（會呼叫模型）：在本 lab 用 Node 24 執行 `npm ci && npm run build && node scripts/agent-relay.mjs`。需本機 Chrome（可設 `CHROME_PATH`），以及已登入 DeepSeek 和 OpenCode Go provider 的 `pi`。程式開臨時 loopback server、in-memory SQLite 和兩個隔離 browser contexts。A 選一株藥草並透過 Say 發出 ID；B 從自己的畫面讀通訊和 tile tooltips 來選操作。最多 5 輪，每輪最多 8 個動作，不指定路線。

驗收：B 實際採到一份草藥、A 指定的節點耗盡、雙端完整 snapshot 一致。[本次結果](docs/evidence/agent-relay.json)：`p1: herb-1`，B 一輪採到，最終 `rev=8`。這驗證了指定分工能透過面板跑通，不證明玩家會自發合作；真人試玩留到開發結束後。

### Agent 採藥試玩（選跑，會呼叫付費模型）

用 Node 24 先 `npm ci && npm run build`。安裝 Chrome（非 macOS 預設位置請設 `CHROME_PATH`），登入要使用的 CLI 後執行 `node scripts/agent-forage.mjs openai deepseek go cursor grok`，也可只指定其中一員。每位玩家有獨立房間和 browser context，只收到畫面上的字元地圖及目標選單，不傳 token、原始碼或 admin snapshot。模型每輪最多提出 8 個白名單操作，由瀏覽器點擊；3 輪截止。不使用固定通關路線。

[五人試玩紀錄](docs/evidence/agent-forage.json) 只在全員執行時覆寫；子集另寫 `agent-forage-<ids>.json`（例如 [Go 單獨重跑](docs/evidence/agent-forage-go.json)）。報告，包含觀察、計畫、實際操作及背包變化；未全數達標時 exit 1。這是對可見文字 UI 的單人採集試驗，不測像素辨識、雙人合作或真人樂趣。

Go 除錯：`node scripts/agent-forage.mjs go` 使用 `pi --provider opencode-go --model glm-5.3-flash`。先看 `reports[0].result` 和 `failure.stage`：`cli` 表示啟動、退出或逾時；`decode` 記錄 JSON 語法、陣列長度或非法動作位置；`browser-action` 則查看已驗證的 `turns[].plan` 與實際 `actions`。只記 stdout/stderr 長度，不提交原始文字。舊紀錄沒有保留解碼錯誤，無法反推當次回覆。
