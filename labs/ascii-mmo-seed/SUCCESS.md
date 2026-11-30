---
project: labs/ascii-mmo-seed
purpose: 收斂 browser ASCII/glyph persistent RPG world 的研究與 local-only seed 設計
kind: lab
mainline: complete
usable_tag: none
qualification: none
reviewed: 2026-11-30
source_commit: a962f0a6e65288592eefa334845d4fb3c738bbb5
---

# ascii-mmo-seed 成功契約

## 主線與範圍

本次在 `labs/ascii-mmo-seed/` 建立 local-only browser ASCII/glyph RPG seed：README、SDD、SUCCESS、研究整理、任務板、Node.js 24 LTS/TypeScript/`ws`/SQLite server、browser glyph panel、自動測試、兩 browser context evidence，以及 server crash/recovery transcript。它只代表本機 loopback seed，不是完整 MMO、不提供公網服務、不交付多人 3D，也不移動 `glyph-commons` usable tag。

## 驗收條件

各 AC 證據中的測試數是該階段紀錄。最新[結案重跑](docs/closeout.md)：29/29，功能凍結。

passed 僅表示本 local-only seed 範圍已完成；不代表完整 MMO、公網部署或 3D runtime。

| AC ID | Given／When／Then | 狀態 | 證據或缺口 |
|---|---|---|---|
| AC-01 | Given 已知外部案例 When 建立研究文件 Then Top 10 案例整理來源明確／推測、開源性、技術棧與參考價值 | passed | `docs/research.md` 已整理 Asciilands、兩個 ASCII Realms、Ansenjeo、ascii-royale、Slime & Steel、Nullspire、Rogue MUD、Crypt、Asciicker。 |
| AC-02 | Given 新 lab 方向 When 建立 SDD Then scope、non-goals、loopback policy、protocol、persistence、player/session/token、world model 與 acceptance criteria 清楚 | passed | `SDD.md`。 |
| AC-03 | Given 純世界規則 When 執行 move/gather/attack/craft/say tests Then deterministic snapshot、非法命令不 bump rev、採集/掉落/craft/chat 行為成立 | passed | Node v24.22.3 LTS：`npm install && npm run build && npm test` 通過 6 tests。 |
| AC-04 | Given SQLite transaction layer When join/resume/apply/replay/restart Then joinId 穩定映射、token resume、command idempotency、背包/資源/怪物/chat 持久化成立 | passed | Node v24.22.3 LTS：`npm run build && npm test` 通過 10 tests；`test/db.test.ts` 覆蓋 file DB restart 與 replay/ID_CONFLICT。 |
| AC-05 | Given WebSocket server When clients join/resume/send commands Then welcome/ack/reject/snapshot 協定、broadcast、local-only admin tools 成立 | passed | Node v24.22.3 LTS：`test/ws-e2e.test.ts` 覆蓋 join broadcast、resume/replay、unauthenticated reject、BAD_VERSION、admin snapshot/reset、non-loopback host refusal。 |
| AC-06 | Given browser glyph panel assets When HTTP server serves root/panels/client/css Then local panel 可用入口存在 | passed | `test/ws-e2e.test.ts` 覆蓋 `/`、`/panel-b.html`、`/client.js`、`/style.css`；panel 支援 join/resume、move/gather/attack/craft/say。 |
| AC-07 | Given 兩個真 browser context When join 同房並完成 herb→slime→potion→say loop Then 兩端 final snapshot 一致且有截圖／transcript evidence | passed | `npm run evidence:browser`；證據 `docs/evidence/browser-two-context.json`，截圖 `docs/screenshots/01-two-joined-panel-a.png`、`02-two-joined-panel-b.png`、`03-potion-crafted-panel-a.png`、`04-potion-crafted-panel-b.png`。 |
| AC-08 | Given server 在 command commit 後 ack 前 crash When 重啟並 resume/replay Then actor/rev/位置保持，同 command 不重複結算，同 id 不同 payload 拒絕 | passed | `npm run evidence:recovery`；證據 `docs/evidence/recovery-transcript.json`，`SIGKILL` 後 resume snapshot `rev=2`、`p1.y=8`，replay ack `rev=2`，conflict `ID_CONFLICT`，final rev 不增加。 |

## 現況與缺口

已完成：

- 建立 local-only browser glyph RPG seed 的文件入口。
- 整理外部案例與其對本 lab 的參考價值。
- 定義首版 protocol sketch、persistence model、session/token model、world model 與 acceptance criteria。
- 建立 Node/TypeScript prototype 骨架與純世界規則測試。
- 建立 SQLite transaction layer、join/resume/token、command idempotency 與 file DB restart tests。
- 建立 loopback-only HTTP + WebSocket server 與 WS e2e tests。
- 建立 browser glyph panel assets，HTTP static serving tests 已通過。
- 建立 headless Chrome 兩 browser context evidence script，完成 join、同步、採 herb、打 slime、craft potion、say、雙端 final snapshot 一致。
- 建立 server crash/recovery transcript：command commit 後 ack 前 kill，重啟 resume/replay 不重複結算。

已知範圍限制（不延長本次 prototype 結案）：

- 更多 WebSocket 負例矩陣：unknown command kind、invalid target id、dead actor、craft 非法 recipe、reset 後舊 token 行為。
- 若要標 usable tag，需另建 qualification 並確認 owner 要求。
- 沒有 usable tag；不得把本文件階段說成可玩的 MMO。

## 啟動與驗證

純世界規則、SQLite、WebSocket 與 browser panel 驗證入口：

```bash
cd labs/ascii-mmo-seed
npm install
npm run build
npm test
```

早期里程碑曾執行（非最終測試數）：

- Node v24.22.3 LTS：`npm install` ✅
- Node v24.22.3 LTS：`npm run build` ✅
- Node v24.22.3 LTS：`npm test` ✅（16 tests pass）
- Node v24.22.3 LTS + headless Chrome：`npm run evidence:browser` ✅
- Node v24.22.3 LTS：`npm run evidence:recovery` ✅

本機啟動：

```bash
cd labs/ascii-mmo-seed
npm start
```

面板：

- <http://127.0.0.1:8788/panel-a.html>
- <http://127.0.0.1:8788/panel-b.html>

Browser evidence：

- `docs/evidence/browser-two-context.json`
- `docs/screenshots/01-two-joined-panel-a.png`
- `docs/screenshots/02-two-joined-panel-b.png`
- `docs/screenshots/03-potion-crafted-panel-a.png`
- `docs/screenshots/04-potion-crafted-panel-b.png`

Recovery evidence：

- `docs/evidence/recovery-transcript.json`

已以 prototype 結案。若 owner 要求可用版，再另行決定 qualification 與 usable tag。

## 可用版本

目前 `usable_tag: none`。本 lab 已具備 local-only playable seed、SQLite recovery、idempotency、自動測試與 browser evidence；但尚未建立 qualification，因此不標 usable tag。若 owner 要求可用版，需另開 PR 建立資格紀錄並按 repo 流程標記。
