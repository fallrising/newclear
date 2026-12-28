# OpenShell lab

先讀 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md)、[任務板](docs/tasks/BOARD.md)
與最近 evidence。變更前固定目標／AC，收尾更新來源、實跑與限制。

- 只用 lock 固定的官方 release CLI；不能以 Python 重寫 validator 代替真正 lint。
- prepare 才可下載，必須核對 checksum；run 不自動下載或重設污染 cache。
- runtime 只呼叫 version／policy lint，不啟動 installer、gateway、sandbox、Docker、prover 或 agent。
- fixture 為合成政策，不套用到真機；lint 通過不能寫成 OS／網路／credential enforcement 通過。
- 不讀真 HOME／OpenShell 設定／provider keys；temporary 資料需回收，公開報告只留合成資料。
- 必要檢查：`make prepare` 後 `make check`、根 `python3 scripts/check_indexes.py`、workflow 變動的共用 actionlint及獨立審查。
- 遵循根 AGENTS 與共用交付契約，不部署或發 usable tag。
