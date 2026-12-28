# M1 離線政策 lint 證據

2026-12-28 UTC；Linux x86_64、Python3.12.14。
monorepo 建立基準 `0b29407c4b12bcc50cb020b83aa6c0359de606d8`；
runtime／fixture 候選 `b26656e09776421433bd9a1bf7d552ababe30ca4`。
官方 release／commit／artifact pin 見 [lock](../../upstream.lock.json)。

| 驗證 | 命令／cwd | 實際結果 |
| --- | --- | --- |
| 網路準備 | `make prepare`，`labs/openshell-lab` | 真固定官方下載成功，`downloaded:true`，archive SHA256 符合 lock；只寫 ignored cache |
| 離線準備 | `python3 prepare.py --archive <fixed-archive>`，同目錄 | worker 與回歸驗證成功，沒有下載；cached prepare 也成功 |
| 真 CLI | `python3 run.py`，同目錄 | 10 cases／21 CLI invocations；[JSON報告](report.json) |
| 回歸 | `make check`，同目錄 | 7/7：artifact／lock／fixture 污染拒跑、離線 archive、重跑一致、清理、child env |
| 根索引 | 任務專用 venv 的 `python scripts/check_indexes.py`，repo 根 | 65 project contracts、9 capability files，0 error |
| workflows | `python3 .github/scripts/check_workflows.py --cache-dir <task-build>/actionlint`，repo 根 | 固定 actionlint1.7.12，50 root workflows 通過 |

10組政策為2個正例、8個負例。每個政策以 default 與不可達 gateway 入口各跑一次，
核對退出碼、診斷片段及完整 captured output 一致；另有一次真正 `--version`。
公開 JSON 只保留已匹配的診斷片段與退出碼，不保留暫存路徑或個人設定。

初版 scoped-network 範例未明寫 enforcement，獨立審查要求修正。
候選現已明確 REST／enforce／GET `/reports/*`／curl binary／保留域名；更新 fixture hash，
主導及 reviewer 均以真 CLI 重跑成功。這仍是政策 lint，沒有實際傳送 HTTP 請求。

[最終獨立審查](review.md) ACCEPT；7/7 tests、10 cases／21呼叫，與 report.json 比對一致。
archive digest、LICENSE／notices blob 與 release commit 已獨立向 GitHub 核對。
最初 source research 所需下載在命令工具允許的外層權限執行，未變更網路或 host 政策。

沒有全域安裝、gateway、sandbox、Docker、prover、模型或政策套用。
lint 成功不驗 image／provider／driver，也不證明 kernel／network／credential enforcement。
## 遠端 CI

[PR1356](https://github.com/fallrising/newclear/pull/1356) 的候選
`6d34827e16930f4632ec31b549285928c8a1de53` 四項 checks 全部 success：

- [OpenShell lab](https://github.com/fallrising/newclear/actions/runs/52219203788)：真下載、prepare、tests 與 lint run。
- [Project success contracts](https://github.com/fallrising/newclear/actions/runs/52219203678)。
- [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/52219203738)。
- [Workflow static validation](https://github.com/fallrising/newclear/actions/runs/52219203680)。

其後只補文件／證據，最終候選仍須通過對應 CI 後正常合併；最新狀態以 PR 為準。
合併後另於任務板補實際 merge SHA／時間。
