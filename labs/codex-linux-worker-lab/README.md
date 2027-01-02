# Codex Linux Worker Lab

研究把 headless Linux 變成 Codex 執行節點，使用官方 Remote SSH 作基線，獨立驗證 experimental CLI Remote Control。M1 提供安全操作計畫與唯讀預檢，不代表真實宿主已接通。[主線與驗收](SUCCESS.md) · [SDD](SDD.md) · [操作實驗](docs/runbook.md) · [任務板](docs/tasks/BOARD.md)。

文檔檔位：未分級。無新增服務、部署、付費呼叫或私人主機設定。

## Offline check

Python 3.12+ 標準庫，在本目錄：

```sh
python3 -m unittest -v
```

在經授權的 Linux Worker、以專用非 root 使用者執行：

```sh
python3 preflight.py
```

輸出 JSON 僅標記預檢條件；exit 0 表示 SSH 基線的本機前提通過，不代表遠端連線或配對成功。remote_control_help 是選配觀察值，不是 SSH 基線的硬門檻。CLI login status 為本地已登入狀態，不證明 token 或網路仍有效。缺失／逾時請依 runbook 排查。

## L2 / L3 visual worker experiments

[Visual worker runbook](docs/visual-workers.md) records two executable experiments: pinned real Playwright MCP on a fresh headless browser; a fixture-only Computer Use MCP on a private Xvfb display. Neither is the OpenAI native Computer Use. The original SSH / direct mobile pairing AC-03/04 remain pending.

```sh
npm ci --ignore-scripts
python3 visual/browser_smoke.py
python3 visual/gui_smoke.py
```

Run only as a non-root disposable worker. System prerequisites, profile isolation, manual Codex MCP registration, and cleanup are in the runbook. Live Codex model/mobile composition is a separate acceptance gate.
