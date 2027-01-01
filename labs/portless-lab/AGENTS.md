# Portless lab

先讀 [SUCCESS](SUCCESS.md)、[README](README.md)、[SDD](SDD.md) 與 [任務板](docs/tasks/BOARD.md)。
沿用根 AGENTS 與其共用交付契約。2026-12-29 首次交付停在 Draft PR；2027-01-01 owner 已明確授權合併該 PR。release、usable tag 與 deploy 仍需另行授權。

- 本輪驗證真實 npm `portless@0.19.0`。升級須重查 registry integrity、npm gitHead、版本差異與實際 CLI，不把 upstream main 當成已發布套件。
- lab 程式與測試只使用合成資料、loopback listener、高位 HTTP port 與新建的獨立狀態目錄。清理只針對本次建立的程序與檔案。
- 不安裝全域套件，不改 hosts、CA 信任、登入服務、系統代理或使用分享／tunnel。這是可重現的操作邊界，不是 OS sandbox。
- 真 Portless CLI／HTTP 驗收不能以自製代理或 mock 取代；worktree 名稱驗證須使用真正的 Git linked worktree。
- 必要入口：本目錄 `npm ci --ignore-scripts`、`npm run check`、`npm test`；根 `python3 scripts/check_indexes.py`；修改 root workflow 另跑共用 actionlint。
- 實作前更新範圍與 AC；收尾分開保存 runtime、本地 gates、CI、獨立審查與未驗範圍，不把 Draft 當成已合併。
