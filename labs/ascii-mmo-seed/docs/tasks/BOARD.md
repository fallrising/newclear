# ASCII MMO Seed：從可玩原型到結案

**終點**：本機、可持久化的小型合作 RPG，不是公開營運的 MMO。[工程契約](../../SUCCESS.md) AC-01～08 已通過 8/8；這不是「完整遊戲 100%」，不代表好玩或具 usable 資格。以下以可驗證結果盤點，不用功能數推算工期。

| 已完成 | 可查證的結果 |
|---|---|
| 研究、設計與本機邊界 | SDD、8 席同房、32×18 地圖、兩面板；非 loopback 拒絕 |
| 權威世界與復原 | SQLite 持久化、token Resume、命令去重；[提交後 crash](../evidence/recovery-transcript.json) |
| 合作玩法 | 聊天、採草交付、打怪、製藥、喝藥；[兩次遠征不重設房間](../evidence/agent-second.json) |
| 交付與重連 | [回隊](../evidence/agent-rejoin.json)、[遺失回執](../evidence/agent-lost-ack.json)、[未送達可重試或捨棄](../evidence/agent-missing.json) |
| 非戰鬥補給 | 方位、採石返營換藥；[實際模型完成](../evidence/agent-supply-deepseek.json)（早於回營標記） |
| 試玩與證據 | 範圍受限的模型操作、腳本回歸、成功與失敗分存；[新 provider 雙人接力](../evidence/agent-relay-2026-11-30T17-59-02.854Z.json) |
| 面板降噪 | 技術快照／日誌預設收合，操作拒絕仍可見；[雙面板鍵盤開關與接力](../evidence/agent-relay-2026-11-30T18-04-15.291Z.json) |

### 剩餘任務（建議順序，不擴世界）

- [x] **P1 回營實測**：[新 Flash 返程](../evidence/agent-return-deepseek-2026-11-30T18-11-15.669Z.json)。腳本只準備已採石並開啟方位的起點。模型在真面板選擇全部回程動作，抵達後重新觀察並選擇換藥。這不是無提示發現或整趟 live 去回測試。
- [x] **P2 初次入隊：探索與選一項修正**。兩個新 context 只獲共同目標與操作語法，未分派角色。首次 [8 回合](../evidence/first-party-2026-11-30T18-16-36.194Z.json) 有採草、聊天協商與攻擊，但 p2 在營火西側重複向東不動。本輪只改圖例：▲ 不可踏入，在旁邊互動。重跑 [decode 中止](../evidence/first-party-2026-11-30T18-19-21.272Z.json) 與 [CLI 逾時](../evidence/first-party-2026-11-30T18-21-51.824Z.json) 皆保留；後者精確捕捉 `BLOCKED`。沒有低提示製藥成功，也沒有改善效果證明。這不是先前指定分工的合作試玩。
- [x] **P3 工程結案**：[乾淨目錄重跑與 Claude Code 方向審查](../closeout.md)。29/29、雙端 rev 27、crash/replay rev 2。凍結 prototype，不頒 tag。
- [ ] **開發結束後才做**：依[十分鐘真人盲測](../product-review.md)記錄協作、續玩意願與停測條件；不能由 agent 操作成功代答。
- [ ] **條件式資格決定**：owner 如要求可用版，另 PR 做 qualification，通過才標 seed 的 tag；否則明確以 prototype 結案。不要移動 glyph-commons tag。

## 回營方位（功能與瀏覽器回歸完成）

切換顯示不改選取、不推進 rev、不發送封包；採石後來回切換仍可返營換藥。見 [scripted replay](../evidence/scripted-home-replay.json)。隔離返程的 live 驗收已完成（見 P1）；完整去回試玩先前有舊 DeepSeek／Cursor 三次與新 Flash 一次 CLI 逾時皆保留。

## 營火補給（完成）

範圍：用既有石材與藥水做一次非戰鬥遠征，不增 NPC、貨幣或石材重生。驗收：模型經瀏覽器自行選路採石並返回營火換藥；拒絕不扣料、重送不重付。見 [實測](../evidence/agent-supply-deepseek.json) 和 `test/world.test.ts`、`test/ws-e2e.test.ts`。

## T-0001：研究與設計閉環

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 檢查 repo 狀態與分支，確認從乾淨 main 建立新 lab 文件 | AC-DOC-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 2 | 建立 `README.md`，說明目標、非目標、技術棧與最小 playable loop | AC-DOC-02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 3 | 建立 `docs/research.md`，整理 Top 10 外部案例與來源／推測邊界 | AC-DOC-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 4 | 建立 `SDD.md`，定義 local-only policy、protocol sketch、persistence、session/token、world model 與 AC | AC-DOC-02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 5 | 建立 `SUCCESS.md`，使用 project-success 風格標明 usable_tag none 與 runtime 缺口 | AC-DOC-03 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |

## T-0002：prototype（已結案）

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 6 | 建立 Node.js / TypeScript / ws 專案骨架；SQLite 留待下一 slice | AC-DEV-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 7 | 實作純世界規則與 fixtures：move/gather/attack/craft/say | AC-DEV-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 8 | 實作 SQLite schema、transaction 與 command idempotency | AC-DEV-02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 9 | 實作 WebSocket join/resume/cmd/snapshot | AC-DEV-03 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 10 | 建立樸素 browser glyph panel assets 與 static serving tests | AC-DEV-04 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 11 | 補兩個真 browser context evidence | AC-DEV-05/AC-PROT-01/02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 12 | 補 restart/recovery 與 local-only/security tests | AC-DEV-06/AC-PROT-03 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 13 | closeout：文件盤點、負例補強、usable qualification 判斷 | AC-PROT-01/02/03 | done，見 [closeout](../closeout.md) |  |  | 2026-11-30 |
