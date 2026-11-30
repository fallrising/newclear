---
project: labs/glyph-commons
purpose: 共享渡口：多人權威世界與斷線復原
kind: lab
mainline: complete
usable_tag: usable/glyph-commons/v0.1.0
qualification: ../../docs/project-success/qualifications/glyph-commons.md
reviewed: 2026-11-30
source_commit: 9328bba80bdba91b6cc96c18487abcbc7c502d96
---

## 主線與範圍

見[項目設計與非目標](SDD.md)。本次只寫 `labs/glyph-commons/`：Node.js/TypeScript/`ws`/SQLite 權威狀態服務，以及兩個樸素 browser 測試面板；不接入 A 的入口、不交付多人 3D 場景。

## 驗收條件

| ID | Given/When/Then | 狀態 | 證據／原因 |
|---|---|---|---|
| AC-1 | Given 同一枯木 When 兩人採集 Then 只產一份木材；交付後修橋、到塔點燈，兩端 rev/背包/橋一致 | passed | `npm test` 的 DB 流程與 WS 競爭測試：`AC-1 two actors complete first level with consistent revs`、`AC-1 concurrent harvest over WebSocket produces one wood and converged snapshots`；headless Chrome 兩 context 截圖：`docs/screenshots/01-joined-panel-a.png`、`02-joined-panel-b.png`、`03-final-panel-a.png`、`04-final-panel-b.png`，最終 snapshot `rev=14`、`tree=stump`、`bridge=fixed`、`beacon=lit`。 |
| AC-2 | Given 已提交命令 When 重啟重連重送 Then actor 不變且不再結算；同 id 改 payload 被拒 | passed | DB 層自動測試：`AC-2 same joinId and command replay are recoverable/idempotent`、`file DB restart keeps token and command idempotency`；WS 層自動測試：`AC-2 WebSocket failpoint, restart resume, replay and ID_CONFLICT`、`AC-2 crash after build commit before ack is recoverable and idempotent`、`AC-2 crash after give commit conserves wood on replay`。遮 token transcript：`docs/evidence/ac2-ws-transcript.json`；post-command crash transcript：`docs/evidence/post-command-crash-transcript.json`；補強證據：`docs/evidence/recovery-proof.md`。 |
| AC-3 | Given 協定與示例 When 兩人通關 Then 留存可回放事件及畫面狀態映射 | passed | `docs/packets-and-replay.md` 含版本化封包、兩人通關回放、snapshot→畫面狀態對照表；`docs/replay/ac1-two-player.json` 可由 `AC-3 versioned replay fixture reproduces each rev and snapshot` 自動重放；截圖保存在 `docs/screenshots/`。 |

## 現況與缺口

已實作：

- `src/world.ts`：純世界規則，9×7、河、樹、施工點、橋、塔、採集、交付、修橋、beacon。
- `src/db.ts`：SQLite 單 writer transaction；joinId/token 只存 hash；command `(room, actor, id)` idempotency；檔案 DB 重啟恢復。
- `src/server.ts`：loopback-only HTTP + WebSocket；`join`/`resume`/`cmd`；命名 failpoint `after_join_commit_before_welcome`；reset 權限與玩家 token 分離。
- `public/panel-a.html`、`public/panel-b.html`：兩個 browser context 可操作測試面板。
- `test/ws-e2e.test.ts`：WS failpoint、post-command commit crash、restart resume、command replay、`ID_CONFLICT`、harvest contention、fixture replay、主要 reject reason、invalid token、第五席拒絕。

仍建議補強：

- 更多負面錯誤碼 e2e：目前已覆蓋 `BAD_VERSION`、`OUT_OF_RANGE`、`NO_WOOD`、`NOT_ADJACENT`、`BRIDGE_FIXED`、`INVALID_TOKEN`、`ROOM_FULL`；可再補無效 args、give 自己、未知 command kind 等細分負例。
- UI 展示細節：9×7 grid 在部分 viewport 最右欄略擠。
- 若要接 A 入口或 public service，另開 SDD／PR；本 lab 只證明 loopback test panels 與協定。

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

- Node v24.22.3 LTS：`npm ci` ✅
- Node v24.22.3 LTS：`npm run build` ✅
- Node v24.22.3 LTS：`npm test` ✅（11 tests pass）
- headless Chrome 兩 context AC-1 通關 ✅
- WS AC-1 concurrent harvest ✅
- WS AC-2 restart/replay/id-conflict/post-command crash e2e ✅
- WS AC-3 fixture replay ✅
- Claude Opus 截圖 review：無功能 blocker ✅
- agy 業務邏輯 review：無阻塞問題 ✅

## 可用版本

預定標記 `usable/glyph-commons/v0.1.0`；範圍、Node 24 LTS 實跑與限制見[資格紀錄](../../docs/project-success/qualifications/glyph-commons.md)。合併後建立 annotated tag 並回讀遠端 tag object／peeled commit；此標記只代表本地 loopback 實驗能力，不代表 public deployment 或 A 入口整合。
