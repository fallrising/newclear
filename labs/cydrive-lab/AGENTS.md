# CyDrive lab

先讀 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md) 與
[任務板](docs/tasks/BOARD.md)。修改前更新範圍與 AC，收尾保留實跑、來源與缺口。

- 只執行 lock 固定的乾淨上游，不修改上游、不用重寫實作冒充試跑。
- prepare 可下載；runtime 只用合成資料及 loopback。不得載入真 config/session/token。
- 不啟動上游 CLI、自動掛載或 registry 工具；沒有真 Telegram 的結果明說 local-only。
- known-defect assertions 通過表示缺陷重現，不代表雲端可靠性通過。
- 必要檢查：`make prepare`、`make check`、`make run`、根索引；workflow 修改須共用 lint。
- Git／PR／審查依根 AGENTS 與共用交付政策；不部署或發布 tag。
