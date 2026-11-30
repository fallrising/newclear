# Glyph Commons AC-3 封包、回放、snapshot 對照

## 版本化示例封包

### Join / welcome

Client：

```json
{ "v": 1, "type": "join", "room": "default", "joinId": "client-held-high-entropy-secret" }
```

Server（token 已遮）：

```json
{
  "v": 1,
  "type": "welcome",
  "selfActorId": "p1",
  "token": "(redacted)",
  "snapshot": {
    "v": 1,
    "type": "snapshot",
    "rev": 1,
    "players": [{ "id": "p1", "x": 1, "y": 3, "wood": 0 }],
    "tree": "standing",
    "bridge": "broken",
    "beacon": "off"
  }
}
```

### Resume

```json
{ "v": 1, "type": "resume", "token": "(redacted)" }
```

成功同樣回 `welcome`，含 `selfActorId`、新 token、全量 snapshot。

### Commands

```json
{ "v": 1, "type": "cmd", "id": "a-1", "kind": "move", "args": { "dir": "N" } }
{ "v": 1, "type": "cmd", "id": "a-2", "kind": "harvest", "args": {} }
{ "v": 1, "type": "cmd", "id": "a-3", "kind": "give", "args": { "actorId": "p2" } }
{ "v": 1, "type": "cmd", "id": "b-1", "kind": "build", "args": {} }
```

成功：

```json
{ "v": 1, "type": "ack", "id": "a-1", "rev": 2 }
```

拒絕（不改 rev）：

```json
{ "v": 1, "type": "reject", "id": "a-1", "reason": "ID_CONFLICT" }
```

成功命令 commit 後廣播全量 snapshot。若此命令在第一位玩家 join 後立即執行，join snapshot 為 rev 1，因此第一個成功 command ack 通常是 rev 2；兩人通關 fixture 中兩人 join 後從 rev 2 起算。

## 兩人通關回放

初始：A=`p1`、B=`p2`，兩人都在 `(1,3)`。新席加入會改變 `players`，因此也 bump rev；兩人都 join 後 rev 為 2。

| 步驟 | Actor | Command | 預期重點 |
| --- | --- | --- | --- |
| 1 | p1 | `move N` | p1 `(1,2)`, rev 3 |
| 2 | p1 | `move E` | p1 `(2,2)`, rev 4 |
| 3 | p1 | `harvest` | tree `stump`, p1 wood 1, rev 5 |
| 4 | p1 | `move W` | p1 `(1,2)`, rev 6 |
| 5 | p1 | `give p2` | p1 wood 0, p2 wood 1, rev 7 |
| 6 | p2 | `move E` | p2 `(2,3)`, rev 8 |
| 7 | p2 | `move E` | p2 `(3,3)`, rev 9 |
| 8 | p2 | `build` | bridge `fixed`, p2 wood 0, rev 10 |
| 9 | p2 | `move E` | p2 `(4,3)` on bridge, rev 11 |
| 10 | p2 | `move E` | p2 `(5,3)`, rev 12 |
| 11 | p2 | `move E` | p2 `(6,3)`, rev 13 |
| 12 | p2 | `move E` | p2 `(7,3)`, beacon `lit`, rev 14 |

可用 Panel A/B 手動操作並用 `/admin/snapshot?room=default` 記錄最終狀態。

## snapshot → 畫面狀態對照表

| Snapshot 欄位 | 面板畫面 | A 整合者替換 reducer 時的含義 |
| --- | --- | --- |
| `rev` | Snapshot 區與 log 中的版本 | 只套用 `rev` 較新的狀態；本實驗使用全量 snapshot |
| `players[].id` | 格子內 `p1`/`p2` 標籤 | 穩定 actor，不靠顯示名稱猜角色 |
| `players[].x/y` | 9×7 格座標位置 | 權威位置；角色可共格 |
| `players[].wood` | 格子內 `p1:1` 形式 | actor 背包木材數 |
| `tree=standing` | `(2,1)` 顯示 `tree` | 可採集 |
| `tree=stump` | `(2,1)` 顯示 `stump` | 已採完，不再產木 |
| `bridge=broken` | `(4,3)` 顯示 `gap` 並視作河 | 不能通過橋格 |
| `bridge=fixed` | `(4,3)` 顯示 `bridge` | 可通過橋格 |
| `beacon=off` | `(7,3)` 顯示 `tower` | 尚未抵達塔 |
| `beacon=lit` | `(7,3)` 顯示 `beacon*` | 公共 beacon 已點亮 |

## AC-2 手動記錄流程

1. 開 Panel A，按 **Join failpoint**。WS 會在 join commit 後、welcome 前關閉。
2. 再按 **Join**，同一 localStorage joinId 應認回同一 actor；snapshot players 不增加第二席。
3. command replay／`ID_CONFLICT`／post-command crash 使用 `npm test` 的 WS e2e 或自製 WS client 驗證；一般面板收到 ack 後會清 pending，不能作為「ack 已收到後再重送」的手動證據。
4. 重啟服務：保留 `glyph.sqlite`，按 **Resume**，舊 token 應認回同一 actor。服務端會發新 token，但舊 token 仍保留到房間 reset，以避免 welcome 遺失造成鎖死。
