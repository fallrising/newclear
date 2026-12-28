# M1 離線實驗證據

2026-12-28 UTC；Linux x64、Node v24.22.3、Python3.12.14。
monorepo 建立基準 `464276c585a28e59c0d560f3c40704525c5e4e42`；runtime 實作 commit `e37f17056a33576cdb174beaa0628903be3c7a41`；[PR1352](https://github.com/fallrising/newclear/pull/1352)。
上游完整 pin、逐檔 digest 見 [lock](../../upstream.lock.json)。

| 驗證 | 實際命令／cwd | 結果 |
| --- | --- | --- |
| 真原碼實驗 | `node run.mjs`，`labs/alma-lab` | 12/12 scenarios 通過；[機器報告](report.json) |
| lab 回歸 | `make check`，`labs/alma-lab` | 通過；直接執行 `node tests/lab.test.mjs` 亦顯示3/3 tests |
| 獨立重跑 | `node --test --test-isolation=none --test-reporter=spec tests/lab.test.mjs`，同目錄 | reviewer 3/3 通過；[審查](review.md) |
| 索引與導航 | 獨立 venv 的 `python scripts/check_indexes.py`，repo 根 | 63 project contracts、9 llms capability files，0 error |
| workflows | `python3 .github/scripts/check_workflows.py --cache-dir <task-build>/actionlint`，repo 根 | 固定 actionlint1.7.12；48 root workflows 通過 |

初次根檢查缺少現有 CI 明訂的 `opencc-python-reimplemented==0.1.7`，未通過；
安裝到任務專用 venv 後重跑通過。最初 sandbox 無法連到下載代理，
Git clone 與 actionlint 下載經允許的命令權限重試後成功，沒有變更 repo/network 政策。
沒有把環境失敗標為產品測試失敗或略過必要 gate。

source 一致性不是只對本地重新 hash：上游三個模組與 LICENSE 的 Git blob ID
已由 GitHub 固定 ref 讀取，與本地 `git hash-object` 及 lock 比對；reviewer 亦獨立重讀核對。
runner 在 dynamic import 前檢查全部 bytes；污染負例只改 temporary copy，未修改 vendored 來源。

固定時鐘只控制 fixture 先後；合併和預算邏輯直接來自上游。
沒有 server／SQLite／WebSocket／UI／provider／外部 CLI／真實任務成功率或持久恢復驗收。
也沒有付費、global install、release、部署或個人資料接入。

## 遠端 CI

上述 runtime commit 的4項 PR checks 全部 success：

- [Alma lab](https://github.com/fallrising/newclear/actions/runs/52208240081)：Node24.18.0 離線 checks／run。
- [Project success contracts](https://github.com/fallrising/newclear/actions/runs/52208239909)。
- [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/52208239954)。
- [Workflow static validation](https://github.com/fallrising/newclear/actions/runs/52208239926)。

其後的證據／索引文件候選仍須通過其對應 CI；最新狀態以 PR 為準。
合併後由任務板另記實際 merge SHA／時間，不由 CI success 推論已合併。
