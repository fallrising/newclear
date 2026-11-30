# Glyph Commons：可恢復的雙人第一關

[設計圖](SDD.md) · [驗收與缺口](SUCCESS.md) · [封包與回放](docs/packets-and-replay.md)

只在 loopback 提供 WebSocket/HTTP，服務端權威狀態保存在 SQLite。沒有 mesh/glyph/粒子/鏡頭/材質傳輸；瀏覽器只用 snapshot 畫樸素 9×7 測試面板。

## 執行

```bash
cd labs/glyph-commons
npm install
npm run build
GLYPH_RESET_KEY=local-reset npm start
```

開兩個瀏覽器 context：

- http://127.0.0.1:8787/panel-a.html
- http://127.0.0.1:8787/panel-b.html

預設資料庫是 `labs/glyph-commons/glyph.sqlite`。`HOST` 只能是 `127.0.0.1`、`::1` 或 `localhost`。

> `package.json` 鎖 `node >=24`，用 Node LTS 的 `node:sqlite`。已在 Node v24.22.3 LTS 跑通 `npm ci && npm run build && npm test`，見 `docs/evidence/node24-lts.json`。

## 協定摘要

- join：`{ "v":1, "type":"join", "room":"default", "joinId":"高熵秘密" }`
- resume：`{ "v":1, "type":"resume", "token":"上次 welcome token" }`
- welcome：`{ "v":1, "type":"welcome", "selfActorId":"p1", "token":"新 token", "snapshot":{...} }`
- cmd：`{ "v":1, "type":"cmd", "id":"a-1", "kind":"move", "args":{"dir":"N"} }`
- ack/reject：成功回 `ack(id,rev)` 並廣播全量 snapshot；拒絕回 `reject(id,reason)` 且不改 rev。

錯誤碼包含：`BAD_VERSION`、`INVALID_TOKEN`、`ROOM_FULL`、`OUT_OF_RANGE`、`NO_WOOD`、`ID_CONFLICT`，並另有 `BAD_REQUEST`、`NOT_ADJACENT`、`TREE_EMPTY`、`BRIDGE_FIXED`、`UNKNOWN_ACTOR`。

## 世界規則

- 9×7，x 向東、y 向南。
- 樹 `(2,1)`、河 `x=4`、施工點 `(3,3)`、橋 `(4,3)`、塔 `(7,3)`、出生 `(1,3)`。
- 角色可共格；單房最多四席 `p1..p4`。
- 站在樹四鄰可 `harvest`：全房只產一木，樹變 stump。
- `give` 只能把 1 木給距離 ≤ 1 的其他 actor。
- 在 `(3,3)` `build` 消耗 1 木，橋從 broken 變 fixed。
- 河不可進入；橋 fixed 後可進 `(4,3)`。
- 首次移動到 `(7,3)` 點亮公共 beacon；不阻止同伴移動。

## 恢復與失敗測試

- DB 只存 joinId/token 的 SHA-256 hash，不列印秘密。
- 新席 join 會 bump rev 並廣播 snapshot；同一 joinId 重送 join 會認回原 actor 並發新 token，不占第二席、不 bump rev。
- resume 以 token hash 查 session，成功後再發一個新 token；舊 token 保留，避免 welcome 遺失造成鎖死。
- commands 以 `(room, actor, id)` 唯一保存 payload hash 與結果：
  - 同 id 同 payload：回原 ack/reject，不重套用、不加 rev。
  - 同 id 不同 payload：`ID_CONFLICT`。
- 命名 failpoint：join 訊息加 `"failpoint":"after_join_commit_before_welcome"`，服務端會在 commit 後、welcome 前關閉 WS。Panel 的 **Join failpoint** 按鈕可操作。

## 測試

```bash
npm run build
npm test
```

目前自動測試覆蓋：

1. 兩 actor 採集/交付/修橋/到塔，snapshot rev、背包、橋、beacon 一致。
2. join commit 後 welcome 遺失等價重試、同 command id 重送、同 id 改 payload 拒絕。
3. 檔案 DB 重啟後 token resume 與 command idempotency。
4. WS failpoint、post-command commit crash、重啟 resume、相同 id 重送、同 id 改 payload、無效 token、第五席拒絕與主要 reject reason。

## 管理 HTTP

管理權限與玩家 token 分開：

- `POST /admin/reset?room=default`，header `x-reset-key: $GLYPH_RESET_KEY`，重置房間並關閉該房現有 WS。
- `GET /admin/snapshot?room=default`，只讀 snapshot，供測試記錄。

## 備份

SQLite 使用 WAL；服務執行中只複製 `glyph.sqlite` 可能漏掉已提交的 WAL pages。測試備份建議：

1. 先乾淨停止服務，再一起複製 `glyph.sqlite`、`glyph.sqlite-wal`、`glyph.sqlite-shm`；或
2. 在沒有 writer 活動時，用 SQLite backup 工具 / `VACUUM INTO` 產生一致副本。

本 lab 不提供公開 backup HTTP endpoint。可用本地腳本建立一致性副本並跑 `PRAGMA integrity_check`：

```bash
npm run backup -- ./glyph.sqlite ./backups/glyph.sqlite
```

需要本機 Chrome 時，可重跑兩個真 browser context 同時採集證據：

```bash
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run evidence:browser-race
```

## 證據

- AC-1 headless browser 截圖：`docs/screenshots/`。
- AC-1 browser concurrent harvest race：`docs/evidence/browser-harvest-race.json`、`docs/screenshots/05-race-final-panel-a.png`、`docs/screenshots/06-race-final-panel-b.png`。
- AC-2 WS transcript：`docs/evidence/ac2-ws-transcript.json`。
- Recovery proof follow-up：`docs/evidence/recovery-proof.md`。
- Post-command crash transcript：`docs/evidence/post-command-crash-transcript.json`。
- AC-3 封包、回放與 snapshot 對照：`docs/packets-and-replay.md`。
- 可執行回放 fixture：`docs/replay/ac1-two-player.json`。
- Node 24 LTS qualification：`docs/evidence/node24-lts.json`。
- Panel polish 截圖更新：`docs/evidence/panel-polish-2026-11-30.md`。
- Game-like panel redesign：`docs/evidence/game-panel-2026-11-30.md`。
- 可用版本資格：`../../docs/project-success/qualifications/glyph-commons.md`。
