## T-0001

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | Given 同一枯木 When 兩人採集 Then 只產一份木材 | AC-1 | done | 2026-11-30 | 2026-11-30 | DB 規則、headless browser 截圖與 WS concurrent harvest 測試通過。 |
| 2 | Given 已提交命令 When 重啟重連重送 Then actor 不變且不再結算 | AC-2 | done | 2026-11-30 | 2026-11-30 | join failpoint、post-command crash、restart resume、replay 與 ID_CONFLICT 測試通過。 |
| 3 | Given 協定與示例 When 兩人通關 Then 留存可回放事件及畫面狀態映射 | AC-3 | done | 2026-11-30 | 2026-11-30 | 封包文件、snapshot 對照與 `docs/replay/ac1-two-player.json` 自動回放通過。 |

## T-0002 Recovery proof follow-up

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | command commit 後 ack/broadcast 前 crash failpoint | AC-2 | done | 2026-11-30 | 2026-11-30 | `GLYPH_FAIL_AFTER_CMD_ID` 與 build/give crash 測試通過。 |
| 2 | 兩人同時採集競爭 | AC-1 | done | 2026-11-30 | 2026-11-30 | 兩 WS 不等待同送 harvest，正好一個 ack、一個 `TREE_EMPTY`。 |
| 3 | 可執行通關回放 fixture | AC-3 | done | 2026-11-30 | 2026-11-30 | `docs/replay/ac1-two-player.json` 每步 rev/snapshot 比對通過。 |
| 4 | 主要 reject reason 不改 rev | AC-2 | done | 2026-11-30 | 2026-11-30 | `BAD_VERSION`、`OUT_OF_RANGE`、`NO_WOOD`、`NOT_ADJACENT`、`BRIDGE_FIXED` 等已測。 |
