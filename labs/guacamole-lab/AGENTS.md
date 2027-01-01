# Guacamole lab

遵守 [根 AGENTS](../../AGENTS.md) 與既有交付政策。先讀 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md) 與 [任務板](docs/tasks/BOARD.md)。實作前核對本次範圍、AC 與來源；收尾保留真實結果與未驗證項。

- 本機檢查：`make check`；真實容器／協定驗證：`make integration`。
- `.state/`、憑證、DB、錄影及真實主機資料不進 Git；錯誤輸出不印原始 API body 或 token。
- fixture 只用合成資料與隔離容器網路。不得把 fixture 的無密碼 VNC 配置用到私網真實桌面。
- 共享索引、必要 CI 與獨立審查依根規範；本 lab 不部署、不發布 tag。
