# Tiny Tactics 任務板

## T-0001 單人桌面原型

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 從三格商店選購與調位，錯誤原因可見，非法操作原子拒絕 | AC-01 | in_progress | 2026-11-30T11:30:07Z | | 2026-11-30T11:56:30Z |
| 2 | 戰鬥固定步長、穩定選敵與同步傷害，重播及前後排結果可核對 | AC-02 | in_progress | 2026-11-30T11:30:07Z | | 2026-11-30T11:56:30Z |
| 3 | 五回合結算、生命優先、復員與任一回合結算重新開局 | AC-03 | in_progress | 2026-11-30T11:30:07Z | | 2026-11-30T11:56:30Z |
| 4 | 正式素材、替代棋子與完整瀏覽器操作有截圖和紀錄 | AC-04 | in_progress | 2026-11-30T11:30:07Z | | 2026-11-30T11:56:30Z |

2026-11-30 的規則驗證由元件目錄執行 `npm ci`、`npm run typecheck`、`npm test`（10 項）、`npm run build`。本機 Node 23.11.0 另從乾淨的 commit 匯出重建；CI 使用 Node 24，正常入口的 Chrome 試玩與逐項證據見 [SUCCESS](../../SUCCESS.md)。

[期中重開驗收](https://github.com/fallrising/newclear/actions/runs/46413590081)由正常桌面入口操作，包含先完成整局再重玩、備戰區留有單位時結算重開、模型與貼圖兩種失敗。實際值見 [playthrough.json](../playtest/playthrough.json)。
