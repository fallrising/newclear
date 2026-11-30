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

目前已在本機 Node v24.22.3 LTS 跑通 `npm install && npm run build && npm test`，共 16 tests pass；並跑通 `npm run evidence:browser` 產生兩 browser context evidence。

## 下一步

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

本輪補上非法配方、攻擊缺少 targetId 的 WS 拒絕測試（共 17 tests pass）。下一步是[產品方向審閱與雙人盲測計畫](docs/product-review.md)：先確認兩位真人會不會因彼此而改變行動，再決定是否擴充玩法。
