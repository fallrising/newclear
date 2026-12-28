# Alma lab

先讀 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md) 與 [任務板](docs/tasks/BOARD.md)。
變更前固定本次範圍與 AC，收尾記錄真實結果、來源與未驗事項。

- 上游原碼保留在 `vendor/alma`，不要直接修補；升級要同時更新完整 SHA、逐檔 hash、授權、來源分析和實驗。
- 只跑經 lock 核對的三個模組；synthetic fixture 不可被描述成真模型、GUI、server 或持久恢復證據。
- 必要檢查：`make check`、根 `python3 scripts/check_indexes.py`；workflow 變動另跑共用 actionlint。
- 本輪不接個人 Alma 資料、provider keys、外部 CLI、relay 或付費服務；整合需求另列里程碑。
- 交付遵循根 AGENTS 與共用交付契約，不發 usable tag 或部署。
