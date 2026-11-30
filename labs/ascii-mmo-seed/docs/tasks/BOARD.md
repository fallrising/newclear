## 回營方位（功能與瀏覽器回歸完成）

切換顯示不改選取、不推進 rev、不發送封包；採石後來回切換仍可返營換藥。見 [scripted replay](../evidence/scripted-home-replay.json)。獨立 live 模型返營驗收未完成，三次 CLI 逾時皆保留。

## 營火補給（完成）

範圍：用既有石材與藥水做一次非戰鬥遠征，不增 NPC、貨幣或石材重生。驗收：模型經瀏覽器自行選路採石並返回營火換藥；拒絕不扣料、重送不重付。見 [實測](../evidence/agent-supply-deepseek.json) 和 `test/world.test.ts`、`test/ws-e2e.test.ts`。

## T-0001：研究與設計閉環

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 檢查 repo 狀態與分支，確認從乾淨 main 建立新 lab 文件 | AC-DOC-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 2 | 建立 `README.md`，說明目標、非目標、技術棧與最小 playable loop | AC-DOC-02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 3 | 建立 `docs/research.md`，整理 Top 10 外部案例與來源／推測邊界 | AC-DOC-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 4 | 建立 `SDD.md`，定義 local-only policy、protocol sketch、persistence、session/token、world model 與 AC | AC-DOC-02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 5 | 建立 `SUCCESS.md`，使用 project-success 風格標明 usable_tag none 與 runtime 缺口 | AC-DOC-03 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |

## T-0002：後續 prototype（尚未開始）

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 6 | 建立 Node.js / TypeScript / ws 專案骨架；SQLite 留待下一 slice | AC-DEV-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 7 | 實作純世界規則與 fixtures：move/gather/attack/craft/say | AC-DEV-01 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 8 | 實作 SQLite schema、transaction 與 command idempotency | AC-DEV-02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 9 | 實作 WebSocket join/resume/cmd/snapshot | AC-DEV-03 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 10 | 建立樸素 browser glyph panel assets 與 static serving tests | AC-DEV-04 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 11 | 補兩個真 browser context evidence | AC-DEV-05/AC-PROT-01/02 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 12 | 補 restart/recovery 與 local-only/security tests | AC-DEV-06/AC-PROT-03 | done | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z | 2026-11-30T00:00:00Z |
| 13 | closeout：文件盤點、負例補強、usable qualification 判斷 | AC-PROT-01/02/03 | todo |  |  |  |
