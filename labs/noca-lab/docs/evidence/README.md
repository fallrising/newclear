# M1 實跑紀錄

## 來源與適用範圍

- 研究與被測程式：`NVIDIA/NOCA@3e901c089916543881f0ca2b10014e2e4ef0be1e`。
- Monorepo 開工基準：`05f6c30754f43ce3602622b41c74cdf4ac64bd8f`。
- 準備：Python3.12.14、uv0.13.9、上游 `uv.lock`，依賴置於專用 venv。
- 公開 evidence 只保留合成摘要；沒有真 provider key、私鑰、SQLite 或環境識別。

## 本機驗證

工作目錄為 lab 目錄，使用預設 `.cache/upstream`，不使用開發 source override。

| 命令 | 結果 |
| --- | --- |
| `make prepare` | passed：從空 cache 取得固定 Git commit，核對來源後以 uv0.13.9 `sync --locked --no-dev` 建立環境。 |
| `make check` | passed：11 cases、21 次真 CLI、3 次合成 HTTPS；另有2個來源污染負例。 |
| `make run` | passed：同樣11 cases／21次CLI／3次HTTPS；結果與check一致，暫存與server清理通過。 |
| 根 `python scripts/check_indexes.py`（專用檢查 venv，含 OpenCC0.1.7） | passed：完整 checkout，75項契約、13個llms檔，0 error。 |
| 根 `python3 .github/scripts/check_workflows.py --cache-dir <external-cache>` | passed：pinned actionlint1.7.12，56個 root workflows。 |
| 根 `git diff --cached --check` | passed。 |

[report.json](report.json) 為真正整合入口 `make check` 的精簡 stdout，無需模型設定。
HTTP422 在 exit0 封套中保留 status，`lite-status.error_count` 增加；
不受信任 TLS 為 exit5，亦保存 transport error。非法路徑未到達 controller。
`check` 額外在私有來源副本加入變更／新檔，兩者均拒絕且未啟動 CLI。

## CI 與獨立審查

[獨立審查 ACCEPT](review.md)，列明實際範圍及候選檔案 hash；遠端 CI 基準 `c64e65bf8df04740d0a6c25c5929f5b62b5086b1` 的4項檢查皆 success：

- [NOCA lab](https://github.com/fallrising/newclear/actions/runs/53095683291)
- [Project success contracts](https://github.com/fallrising/newclear/actions/runs/53095683201)
- [Workflow static validation](https://github.com/fallrising/newclear/actions/runs/53095683233)
- [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/53095683197)

最終文件更新後仍核對候選 head 的 CI；合併與遠端讀回見[任務板](../tasks/BOARD.md)。
獨立 reviewer 另對 `c64e65bf8df04740d0a6c25c5929f5b62b5086b1` 相對 main 的完整diff給予ACCEPT，無阻擋問題。

## 尚未執行

- 真 Codex CLI binary／Docker image、OpenShell gateway／sandbox、VM provisioning。
- 真 computer／browser／terminal controllers、桌面 screenshot／click／type 與視覺成功率。
- Responses model route、provider 呼叫、成本／延遲評測、作業系統隔離。

環境在一般執行層無 Docker daemon 存取權；本輪採 [SDD](../../SDD.md) 已定義的
Lite 本機協定範圍。普通命令 sandbox 不允許建立 loopback socket，實驗透過授權的
外層命令執行；這是驗證環境限制，不代表 NOCA 的 sandbox enforcement 測試。

所有 HTTPS 回覆來自合成 controller，且它不執行請求內容。詳見 [實驗手冊](../experiments.md)。

## 交付候選

已實跑的程式與 lock commit：`2632698e3aee95e9482354682114f0028b314c0c`。
[PR1383](https://github.com/fallrising/newclear/pull/1383) 合併並行 main 的共享索引插入，保留兩個 lab；
整合後根索引76項契約／13個llms檔及57個workflow lint通過，NOCA程式與lock未改。
