---
project: labs/glyph-commons
purpose: 共享渡口：多人權威世界與斷線復原
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-11-30
source_commit: bd16d717c51d40ac9ac0681cb1b7da7fb13adb84
---

## 主線與範圍

見[項目設計與非目標](SDD.md)。本次只寫 `labs/glyph-commons/`：Node.js/TypeScript/`ws`/SQLite 權威狀態服務，以及兩個樸素 browser 測試面板；不接入 A 的入口、不交付多人 3D 場景。

## 驗收條件

| ID | Given/When/Then | 狀態 | 證據／原因 |
|---|---|---|---|
| AC-1 | Given 同一枯木 When 兩人採集 Then 只產一份木材；交付後修橋、到塔點燈，兩端 rev/背包/橋一致 | passed | `npm test` 的 `AC-1 two actors complete first level with consistent revs`；headless Chrome 兩 context 截圖：`docs/screenshots/01-joined-panel-a.png`、`02-joined-panel-b.png`、`03-final-panel-a.png`、`04-final-panel-b.png`，最終 snapshot `rev=14`、`tree=stump`、`bridge=fixed`、`beacon=lit`。 |
| AC-2 | Given 已提交命令 When 重啟重連重送 Then actor 不變且不再結算；同 id 改 payload 被拒 | pending | DB 層自動測試：`AC-2 same joinId and command replay are recoverable/idempotent`、`file DB restart keeps token and command idempotency` 已通過；WS failpoint 手動入口已實作，尚缺自動化 WS/瀏覽器層 transcript，因此主線保留 pending。 |
| AC-3 | Given 協定與示例 When 兩人通關 Then 留存可回放事件及畫面狀態映射 | passed | `docs/packets-and-replay.md` 含版本化封包、兩人通關回放、snapshot→畫面狀態對照表；截圖保存在 `docs/screenshots/`。 |

## 現況與缺口

已實作：

- `src/world.ts`：純世界規則，9×7、河、樹、施工點、橋、塔、採集、交付、修橋、beacon。
- `src/db.ts`：SQLite 單 writer transaction；joinId/token 只存 hash；command `(room, actor, id)` idempotency；檔案 DB 重啟恢復。
- `src/server.ts`：loopback-only HTTP + WebSocket；`join`/`resume`/`cmd`；命名 failpoint `after_join_commit_before_welcome`；reset 權限與玩家 token 分離。
- `public/panel-a.html`、`public/panel-b.html`：兩個 browser context 可操作測試面板。

仍建議補強：

- AC-2 的 WS/瀏覽器層自動化：failpoint 後同 joinId 重試、服務重啟後 resume、相同 id 重送不加 rev、同 id 改 payload 回 `ID_CONFLICT`。
- 更多負面錯誤碼 e2e：`BAD_VERSION`、`OUT_OF_RANGE`、`NO_WOOD`、`NOT_ADJACENT`、`BRIDGE_FIXED`。
- UI 展示細節：9×7 grid 在部分 viewport 最右欄略擠。
- 交付前在正式 Node.js LTS（支援 `node:sqlite` 的版本，package 鎖 `>=24`）再跑一次 build/test；本次開發機為 Node v23.11 + `--experimental-sqlite`。

## 啟動與驗證

```bash
cd labs/glyph-commons
npm install
npm run build
npm test
GLYPH_RESET_KEY=local-reset npm start
```

面板：

- <http://127.0.0.1:8787/panel-a.html>
- <http://127.0.0.1:8787/panel-b.html>

本次已執行：

- `npm run build` ✅
- `npm test` ✅（4 tests pass）
- headless Chrome 兩 context AC-1 通關 ✅
- Claude Opus 截圖 review：無功能 blocker ✅
- agy 業務邏輯 review：無阻塞問題 ✅

## 可用版本

`usable_tag: none`。本輪提供本地 loopback first playable 與 AC-1／AC-3 證據；AC-2 的核心恢復/idempotency 有 DB 層測試，但尚缺 WS／瀏覽器層自動化證據，因此不建立 usable tag、不宣稱主線 complete。
