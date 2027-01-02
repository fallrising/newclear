---
project: labs/codex-linux-worker-lab
purpose: 驗證 Linux Codex Worker 的 Remote SSH 與 headless 配對流程
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-02
source_commit: 4604aacd8aff23b4b499cd4cb200ac8a4ca1687f
---

# 主線目標

## 主線與範圍

可重現地使用官方 App 操作隔離的 Linux 專案，另驗證直接配對是否可行。M1 固化文件與離線工具，M2/M3 真實宿主待驗；不部署、不修改私人基礎設施、不取用私人憑證。T-0002 新增 L2 headless browser、L3 fixture-only Computer Use MCP，保留獨立真實 Codex/mobile 驗收，不縮減原主線。

## 驗收條件

| ID | 情境 | 狀態 | 證據 |
| --- | --- | --- | --- |
| AC-01 | Given 官方文件，When 選擇 Linux 執行模式，Then 分清 SSH 基線、實驗配對、信任邊界及回滾 | passed | [來源與方案](SDD.md)、[runbook](docs/runbook.md) |
| AC-02 | Given 合成 CLI 與系統狀態，When 執行預檢，Then 判斷必備條件、選配功能及錯誤且不輸出秘密 | passed | Python 3.12.16；[8 項離線正負例](test_preflight.py) 全通過 |
| AC-03 | Given 隔離 Linux 與桌面 App，When 建立遠端專案並以手機控制，Then 驗證遠端讀寫、Git、測試及重連 | pending | 需真實主機及 App |
| AC-04 | Given 支援 remote-control 的 CLI，When 配對並停啟 daemon，Then 記錄是否能無桌面連線、重連及停止 | pending | 需真實帳號與客戶端，失敗保留證據 |
| AC-05 | Given 鎖定 Playwright MCP 與可信合成頁，When 經 stdio MCP 導航、點擊、讀 snapshot、截圖，Then 狀態與 PNG 可核對 | passed | [L2 smoke](visual/browser_smoke.py)，[hosted CI 真實瀏覽器](https://github.com/fallrising/newclear/actions/runs/53302258416/job/165070515815) |
| AC-06 | Given 獨立 Xvfb fixture MCP，When 模擬滑鼠、鍵盤、截圖及越界輸入，Then 真實視窗提交且拒絕越界 | passed | [L3 smoke](visual/gui_smoke.py)，[hosted CI 真實 Xvfb](https://github.com/fallrising/newclear/actions/runs/53302258416/job/165070515815) |
| AC-07 | Given GUI 工具契約，When 使用合成正負例，Then 拒絕非法座標、文字、未知工具且不經 shell | passed | Python 3.12.16 [5 項工具測試](test_visual.py) |
| AC-08 | Given 真實 Codex CLI 與已配對手機，When 掛載 L2/L3 MCP 並指派任務，Then 回讀合成提交與圖像且不越界 | pending | [手動驗收](docs/visual-workers.md)，需真實帳號與裝置 |

## 啟動與驗證

見 [README](README.md)。M1 Python 3.12.16 執行 python3 -m unittest -v，8/8 通過；測試使用合成 CLI 與 OS 邊界，不登入、不連私人主機或呼叫模型。

T-0002 Python 3.12.16 工具測試 5/5，npm ci (Node 24.24.0 / npm 11.21.3) 與真實 Playwright MCP initialize/tools/list 通過；本機 chromium wrapper 的 binary 缺失、Xvfb/xdotool 不存在，兩個實際 smoke 均未通過。本機限制仍保留；GitHub hosted Ubuntu 24.04 的 [CI run 53302258416](https://github.com/fallrising/newclear/actions/runs/53302258416) 在候選 commit `b48ba56354cf7efa589d40760f0bee88a646700d` 真實執行兩項 smoke 皆通過（browser navigation/click/snapshot/PNG；Xvfb mouse/keyboard/denied coordinate/marker/PNG），第二輪 [CI run 53302432680](https://github.com/fallrising/newclear/actions/runs/53302432680) 瀏覽器通過但 GUI submit 未成功；移除延遲 focus callback，改用視窗映射及 focus 完成後的 readiness marker，須由 [PR 最新 CI](https://github.com/fallrising/newclear/pull/1392/checks) 通過才允許合併。第一輪另 13/13 單元、Project success contracts、Workflow static validation 全通過。未使用模型或真實 Codex 客戶端。

## 現況與缺口

M2/M3 待取得明確的真實測試環境與操作授權；CLI feature help 及離線測試不是 Remote Control 支援證明。Handoff 為後續選配觀察。L2/L3 的真實 Codex／手機整合 AC-08 保持 pending；L3 只限 fixture，不代表一般 Linux GUI 或原生 OpenAI Computer Use。

## 可用版本

無；不得建立 usable tag。
