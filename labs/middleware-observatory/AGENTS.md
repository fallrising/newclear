# Middleware Observatory

先讀 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)、[README](README.md)、[模型契約](docs/model-contract.md)與[任務板](docs/tasks/BOARD.md)。實作前更新範圍與 AC，收尾補實際證據、缺口與接手入口。遵循根 AGENTS 的認領、獨立 checkout、驗收與 PR 規則。

- 模型是 deterministic 教學子集；禁止把它寫成真 Kafka、Redis、MySQL 或性能測試。
- 模型與 DOM 分離，state 可 JSON 序列化；所有操作透過 transition，時間只由明確 action 推進。
- 元件語義與資料流必須有官方來源；模擬省略與教學捷徑在介面及文件保持一致。
- 共用渲染器不可硬編碼某一中間件的規則。新增 adapter 依模型契約，保留未知 action 的明確錯誤。
- 必要檢查：`npm test`、`npm run check`、`npm run build`、`npm run test:browser`；根 `python3 scripts/check_indexes.py`。workflow 變動另跑共用 actionlint。
- 本次界線：純本機／靜態瀏覽器教學，合成資料；真 daemon、容器整合、部署及可用 tag 是後續另外授權的工作。
