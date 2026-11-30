# ASCII MMO Seed SDD：local-only browser glyph RPG seed

## 主線與範圍

本 lab 的主線是設計一個可小步實作的 browser ASCII/glyph multiplayer RPG seed：2–8 人、單個小型持久世界、server-authoritative state、SQLite 持久化、token resume 與 command idempotency。第一階段只提交文件，為後續 prototype 降低範圍風險。

目標體驗不是「完整 MMO」，而是一個能證明方向的 persistent RPG loop：村口出生、看到其他玩家、採集、打 slime、取得掉落、回營火 craft potion、聊天、重啟後仍保持角色與世界。

## Non-goals

- 不提供 public deployment；服務只允許 loopback/local-only。
- 不做完整分片、排隊、付費、GM 後台、反作弊或營運工具。
- 不做 3D-to-ASCII renderer；首版用 CSS/DOM glyph grid。
- 不依賴外部非商業素材；不搬入 OpenMMO 或 Zircon 代碼。
- 不接 A runtime、不聲稱多人 3D 已交付。
- 不修改或移動 `usable/glyph-commons/v0.1.0`。

## Loopback / local-only policy

- HTTP/WebSocket host 預設且首版只允許 `127.0.0.1`、`::1` 或 `localhost`。
- 管理 reset 與玩家 session token 分離。
- 不新增公開 backup、reset 或 snapshot endpoint；測試與備份只在本機執行。
- 文件、log 與 evidence 不記錄 raw joinId/token，只可記 hash 或遮罩後片段。

## 世界模型草案

- 地圖：約 `32×18` tile，x 向東、y 向南。
- 地形：grass、tree、stone、water、campfire、village gate。
- actor：最多 2–8 名玩家；角色可先允許共格，後續再評估碰撞。
- resource：wood、stone、herb。
- monster：slime，server tick 驅動或命令後被動更新；首版不需要複雜 AI。
- item：slime gel、potion。
- actions：`move`、`gather`、`attack`、`craft`、`say`。
- persistence：玩家位置、HP、背包、怪物狀態、資源節點耗竭／重生 timer、聊天短歷史、world rev。

## Player / session / token model

沿用 `glyph-commons` 的安全邊界：

- client 首次 join 產生高熵 `joinId`，服務端只存 hash。
- 同一 `joinId` 重送 join 應認回原 actor，不占第二席。
- welcome 回傳 actor id、短期 token 與全量 snapshot。
- resume 以 token hash 查 session，成功後可輪替新 token。
- token 與 reset key 不混用；log 不輸出 raw secret。

## Protocol sketch

版本化 JSON over WebSocket，首版全量 snapshot，不引入 delta 或 broker。

```jsonc
{ "v": 1, "type": "join", "room": "default", "joinId": "client-secret" }
{ "v": 1, "type": "resume", "token": "previous-token" }
{ "v": 1, "type": "cmd", "id": "c-001", "kind": "move", "args": { "dir": "N" } }
{ "v": 1, "type": "cmd", "id": "c-002", "kind": "gather", "args": { "targetId": "tree-1" } }
{ "v": 1, "type": "cmd", "id": "c-003", "kind": "attack", "args": { "targetId": "slime-1" } }
{ "v": 1, "type": "cmd", "id": "c-004", "kind": "craft", "args": { "recipe": "potion" } }
{ "v": 1, "type": "cmd", "id": "c-005", "kind": "say", "args": { "text": "hi" } }
```

Responses：

- `welcome(selfActorId, token, snapshot)`。
- `ack(id, rev)` 或 `reject(id, reason)`。
- 成功命令 commit 後廣播 `{ v:1, type:"snapshot", rev, ... }`。
- 錯誤碼至少含 `BAD_VERSION`、`BAD_REQUEST`、`INVALID_TOKEN`、`ROOM_FULL`、`ID_CONFLICT`、`OUT_OF_RANGE`、`BLOCKED`、`NOT_ADJACENT`、`NO_RESOURCE`、`NO_ITEM`、`TARGET_GONE`、`DEAD`。

## Persistence model

SQLite 單 writer transaction：

- `rooms(id, rev, seed, created_at, updated_at)`。
- `actors(room_id, actor_id, join_hash, x, y, hp, inventory_json, created_at, updated_at)`。
- `sessions(room_id, token_hash, actor_id, created_at, last_seen_at)`。
- `tiles(room_id, x, y, terrain, resource_json, updated_at)` 或 deterministic map + mutable overlay。
- `monsters(room_id, monster_id, kind, x, y, hp, state_json, updated_at)`。
- `commands(room_id, actor_id, command_id, payload_hash, result_json, created_at)`。
- `chat(room_id, seq, actor_id, text, created_at)`，只保留短歷史。

命令 idempotency：相同 `(room, actor, command_id)` 與相同 payload 回放原結果；相同 id 不同 payload 拒絕 `ID_CONFLICT`；成功更新世界與 rev 後才回 ack / 廣播。

## Acceptance criteria

| AC | Given / When / Then | 目標證據 |
|---|---|---|
| AC-1 | Given 兩個 browser context When join 同一 room Then 彼此可見並收到一致 rev/snapshot | browser transcript + screenshots |
| AC-2 | Given 玩家在村口 When gather wood/herb 並與 slime 戰鬥 Then 背包與 slime/resource 狀態由 server 權威一致更新 | automated tests + snapshots |
| AC-3 | Given 背包含 herb + slime gel When 在營火 craft potion Then 消耗材料並產出 potion；非法配方不改 rev | DB tests + WS tests |
| AC-4 | Given 已提交命令 When client 重送同 command id Then 不重複結算；同 id 不同 payload 回 `ID_CONFLICT` | idempotency tests |
| AC-5 | Given server 重啟 When player resume Then actor、背包、地圖資源與怪物狀態保持 | restart/recovery transcript |
| AC-6 | Given local-only policy When 啟動 server Then 非 loopback host 被拒；secret 不進 log | config tests + log review |

## 開發順序建議

1. 保持文件 PR 小範圍合併。
2. 純世界規則與 fixtures。
3. SQLite schema + transaction + idempotency tests。
4. WebSocket join/resume/cmd/snapshot。
5. 樸素 browser panel 與兩 context evidence。
6. restart/crash recovery tests。
