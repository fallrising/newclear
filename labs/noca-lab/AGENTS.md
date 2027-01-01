# NOCA lab

先讀 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md)、
[技術分析](docs/architecture.md)、[實驗手冊](docs/experiments.md)、
[任務板](docs/tasks/BOARD.md) 與最近 evidence。

- 來源必須固定完整 SHA；prepare 才能下載，run 不追 latest、不改上游、不偷偷補依賴。
- 呼叫真 `noca_agent` CLI，不在 lab 重寫 Lite validator 或 SQLite store 當作被測程式。
- controller 是合成替身，不得執行請求中的 shell、連外部網站、操作桌面或使用真憑證。
- 區分 CLI exit code、HTTP status、結果 body、SQLite 記錄；HTTP200／exit0 本身不是任務完成證據。
- 保留 Lite 與 Codex wrapper 的差異：Lite 使用靜態路由表，Codex `noca-service` 使用 live schema。
- 不把協定替身、Python 網路 guard 或本機來源檢查寫成 GUI、模型或 kernel isolation 驗收。
- 必要檢查：`make prepare` 後 `make check`、`make run`；根 `python3 scripts/check_indexes.py`、staged diff check；workflow 變動須共用 actionlint；合併前獨立審查及必要 CI。
- 收尾更新 evidence／SUCCESS／索引；任務板用實際 merge 時間結案。沿用根交付政策，不部署或發布。
