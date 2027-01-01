# Learning Dashboard Design lab

先讀 [SUCCESS](SUCCESS.md)、[README](README.md)、[SDD](SDD.md)、[任務板](docs/tasks/BOARD.md) 與最近的 [驗證紀錄](docs/evidence/README.md)。
實作前更新範圍、AC 與預定驗證，收尾保存實際結果、限制與遠端版本。

- 三個 demo 使用同一份合成資料；不得加入私人帳號、部署識別、服務網址或憑證。
- 保留八項設計契約：一致卡片、一卡一主角、閱讀層級、色彩語義、去軸圖表、時間隱喻、空地敘事與紙感質地。
- 根本地驗證入口為 `npm run build`、`npm run check`、`npm run export`；在 lab 目錄執行。新增行為依 AC 驗證，不用字串比對代替真實互動。
- 每次提交前跑 repo 根 `python3 scripts/check_indexes.py` 與 `git diff --cached --check`；修改根 workflow 時另跑 `.github/scripts/check_workflows.py`。
- 視覺與互動驗收需瀏覽器證據；Node 渲染檢查不能證明排版、眯眼閱讀或完整無障礙。沿用歷史證據須標記原始碼版本及相關差異。
- 本機 lab 預設長期可用。可選展示 TTL 必須固定且可測，不隨建置延長；期限關閉的是服務，無法撤回已下載的 HTML。
- 交付依根 AGENTS 與 owner 當次授權。本輪已授權 PR 合併；沒有新部署、既有站台變更或 release/tag 授權。
