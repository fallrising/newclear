# Codex Linux Worker Lab

## T-0001

Owner 直接指示：建立 Lab 並合併。M1 為 runbook、離線 preflight；真實宿主另待授權與驗收。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | 官方路徑、信任邊界與實驗步驟 | AC-01 | done | 2027-01-02T12:34:19Z | 2027-01-02T12:40:20Z | 2027-01-02T12:40:20Z |
| 02 | 唯讀預檢及離線正負例 | AC-02 | done | 2027-01-02T12:34:19Z | 2027-01-02T12:40:20Z | 2027-01-02T12:40:20Z |
| 03 | 真實 SSH 開發流程與手機控制 | AC-03 | todo | | | |
| 04 | Headless 直接配對與重啟驗收 | AC-04 | todo | | | |

M1 [#1390](https://github.com/fallrising/newclear/pull/1390) 已合併於 2027-01-02T12:40:20Z，merge SHA `e1ba6affa0dfbf580b5cedf4c846aa4787632f4e`。Lab 8/8、Project success contracts、llms.txt CI、Workflow static validation 全通過。真實 host / client 未驗；AC-03/04 保持 todo。

## T-0002

Owner 直接指示：新增 L2 Browser Worker、L3 Computer Use Worker 實驗模組；不操作真人宿主。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| 05 | 真 Playwright MCP headless fixture | AC-05 | in_progress | 2027-01-02T13:04:24Z | | 2027-01-02T13:14:51Z |
| 06 | 獨立 Xvfb fixture-only MCP 實驗 | AC-06 | in_progress | 2027-01-02T13:04:24Z | | 2027-01-02T13:14:51Z |
| 07 | GUI 工具契約和拒絕測試 | AC-07 | in_progress | 2027-01-02T13:04:24Z | | 2027-01-02T13:14:51Z |
| 08 | Codex CLI / 手機真實整合 | AC-08 | todo | | | |
