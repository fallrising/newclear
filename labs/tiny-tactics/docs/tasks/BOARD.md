# Tiny Tactics 任務板

## T-0001 單人桌面原型

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 從三格商店選購與調位，錯誤原因可見，非法操作原子拒絕 | AC-01 | done | 2026-11-30T11:30:07Z | 2026-11-30T11:53:02Z | 2026-11-30T11:58:27Z |
| 2 | 戰鬥固定步長、穩定選敵與同步傷害，重播及前後排結果可核對 | AC-02 | done | 2026-11-30T11:30:07Z | 2026-11-30T11:53:02Z | 2026-11-30T11:58:27Z |
| 3 | 五回合結算、生命優先、復員與任一回合結算重新開局 | AC-03 | done | 2026-11-30T11:30:07Z | 2026-11-30T11:58:15Z | 2026-11-30T11:58:27Z |
| 4 | 正式素材、替代棋子與完整瀏覽器操作有截圖和紀錄 | AC-04 | done | 2026-11-30T11:30:07Z | 2026-11-30T11:58:15Z | 2026-11-30T11:58:27Z |

2026-11-30 的規則驗證由元件目錄執行 `npm ci`、`npm run typecheck`、`npm test`（10 項）、`npm run build`。本機 Node 23.11.0 另從乾淨的 commit 匯出重建；CI 使用 Node 24，正常入口的 Chrome 試玩與逐項證據見 [SUCCESS](../../SUCCESS.md)。

[期中重開驗收](https://github.com/fallrising/newclear/actions/runs/46413590081)由正常桌面入口操作，包含先完成整局再重玩、備戰區留有單位時結算重開、模型與貼圖兩種失敗。實際值見 [playthrough.json](../playtest/playthrough.json)。

已交付。[五回合主功能 #1118](https://github.com/fallrising/newclear/pull/1118) 與[期中重開 #1121](https://github.com/fallrising/newclear/pull/1121) 均通過必要 CI 並合併。遠端 main 的元件內容已與驗收候選比對一致；規則與瀏覽器結果見 [SUCCESS](../../SUCCESS.md)。

## T-0002 排陣與開場集火預覽

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 重用選敵規則，驗證調位前後 | AC-05 | done | 2026-11-30T14:57:04Z | 2026-11-30T15:04:47Z | 2026-11-30T15:04:58Z |
| 2 | 棋盤標記、文字及本機 Chrome 試玩 | AC-06 | done | 2026-11-30T14:57:04Z | 2026-11-30T15:04:47Z | 2026-11-30T15:04:58Z |

技術與美術設計採用 Claude Code Opus 5.5 的靜態截圖與程式碼諮詢，實作保留實線／虛線、互瞄偏移、目標準星及文字座標。Pi 的 OpenCode GLM 5.3 提供選敵純函式初稿，主導整合至戰鬥與預覽，實測排陣交換、平面替代與五回合重開。

[功能 PR #1133](https://github.com/fallrising/newclear/pull/1133) 通過必要 CI 並合併，主線元件讀回與本機驗收候選一致。
