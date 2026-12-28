# DeepSeek Harness lab

先讀 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md)、[任務板](docs/tasks/BOARD.md)
及最近 evidence。變更前更新範圍／AC，收尾記錄來源、實跑及限制。

- `vendor` 是固定上游原碼，不直接修補；升級同時更新 pin、hash、Git blob、授權與 scenarios。
- fixture 是合成輸入；不可重寫上游算法後冒充真實行為。
- filesystem 實驗只用新建 temporary directory，不碰真 DSH_HOME／session／認證。
- 不啟動完整 harness／plugins／agent／provider，不付費、不部署／release。
- 必要 gate：`make check`、根 `python3 scripts/check_indexes.py`、workflow 變動的共用 actionlint；交付前獨立審查。
- 遵循根 AGENTS 與共用交付契約；正常重開不等於斷電或跨機恢復驗收。
