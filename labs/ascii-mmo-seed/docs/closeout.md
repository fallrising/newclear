# P3：以本機可玩 prototype 結案，不標 usable

**決定：凍結功能。** 原始契約的終點是可同步、可復原的本機 RPG seed，不是證明玩家想合作。`source_commit` 為此次實際跑過的 `a962f0a6e65288592eefa334845d4fb3c738bbb5`；結案 PR 只有文件與 inventory 更新。

## 獨立方向審查

Claude Code Opus 5.5 唯讀檢視成功契約、近期提交、任務板、真人試驗設計與三份低提示試玩紀錄；未代跑測試。其結論：「凍結。是，後期在磨錯東西。」理由不是回執或羅盤無效，而是繼續優化它們無法回答「為何需要隊友」。雙端快照一致可以由 p1 單獨製藥達成。指定合作任務可完成，低提示時有發話與改變行動的跡象，但三次均未製出藥水；改圖例的效果未證。不要把多跑模型、增加負例數量或頒 tag 當作產品進展。

## 一次乾淨重跑（開發機，不是全新 OS）

將上述 SHA 的 `labs/ascii-mmo-seed` 用 `git archive` 解到新暫存目錄，先確認沒有 `node_modules`、`dist`；使用既有本機 Chrome、Node v24.22.3、npm 11.19.1。

| 命令 | 實測 |
|---|---|
| `npm ci --no-audit --no-fund` | 從 lockfile 安裝 33 packages；npm 對 esbuild/fsevents 提示 install-script policy，未阻擋後續步驟。 |
| `npm run build && npm test` | 成功；29/29，無跳過。 |
| `npm run evidence:browser` | 新暫存 DB、兩個 Chrome context；新 report `pass:true`，兩份 snapshot 完全相等，rev 27。腳本操作，不是兩人合作驗收。 |
| `npm run evidence:recovery` | 新檔案 DB、提交後回覆前 `SIGKILL`；重啟 resume rev 2、同 ID replay 回 rev 2、不同 payload 拒絕 `ID_CONFLICT`、最終 rev 2，`pass:true`。 |

重跑輸出留在暫存副本，沒有覆蓋歷史截圖或 transcript；上述為本次摘要。檢查新 JSON 的 token/joinId 字串欄位（包括引號轉義的日誌字串），browser 無此類值，recovery 兩個均為 redacted 佔位。這不是所有執行環境的安全認證。

## 停止條件

P3 已過，不再加提示、地圖、provider 比賽、腳本成功路線或額外功能。未跑真人試驗；若 owner 要繼續研究玩法，下一步只安排既定的[十分鐘雙人盲測](product-review.md)，不提前教步序。不符合既定條件就保留原型與第一個卡點，不自動開新開發循環；符合也只選一個合作假設驗證。qualification 是另行決策，`usable_tag: none`。
