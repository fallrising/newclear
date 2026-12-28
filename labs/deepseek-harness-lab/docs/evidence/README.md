# M1 離線原碼實驗證據

2026-12-28 UTC；Linux x64、Node v24.22.3。
monorepo 建立基準 `78f9bc3595de6b192a0c45027ede09d88222b15e`；
runtime 實作 commit `3431bd90db4255862a643d69ea7964b6c8e24093`。
上游 pin 與四個檔案的來源 hash 見 [lock](../../upstream.lock.json)。

| 驗證 | 命令／cwd | 實際結果 |
| --- | --- | --- |
| 真上游機制 | `node run.mjs`，`labs/deepseek-harness-lab` | 12/12 scenarios 通過；[JSON報告](report.json) |
| lab 回歸 | `make check`，同目錄 | 5/5 tests，來源污染拒跑、固定 blob／檔案集合、重跑一致與 temporary directory 清理 |
| 索引／導航 | 任務專用 venv 的 `python scripts/check_indexes.py`，repo 根 | 64 project contracts、9 capability files，0 error |
| workflow | `python3 .github/scripts/check_workflows.py --cache-dir <task-build>/actionlint`，repo 根 | 固定 actionlint1.7.12，49 root workflows 通過 |

12個情境包括7個 work accounting、3個 output retention、2個真 filesystem 情境。
存入與重新讀取的是本 lab 合成 event fragments；讀回後呼叫真正 consumed-work fold。
檔案替換失敗情境以佔用的 directory 作目標，核對原 sentinel 保留且沒有 temporary siblings。

來源不是只在本地重算：四個 Git blob ID 已向 GitHub 固定 ref 核對，
runner 的固定 blob ID 另與 lock／bytes 同時核對；不允許只改 lock SHA256 便採用改動程式。
所有 module 通過驗證後才 dynamic import。

開發期額外嘗試在 Node test 內再 spawn Node 的 fresh-process test 遭環境 EPERM，
最終 suite 不依賴子程序。主導已透過命令工具直接執行 CLI，worker 也以兩次分開的 CLI
呼叫比對報告 bytes 一致。這不是斷電、SIGKILL窗口或跨機恢復驗收。

沒有模型、網路、plugin runtime、真 Session provider 或私有資料接入；Node type stripping 不等於上游完整 typecheck。
`readFrom` 回傳完整重疊 chunk，而非 byte-exact 切片；ring 不能跨程序持久保存。
atomic writer 驗到正常同程序檔案重開與受控失敗，不推論硬斷電或 multiwriter 協調。

[獨立審查](review.md) ACCEPT；5/5 tests、12/12 scenarios 並與 report.json 比對一致。
## 遠端 CI

[PR1354](https://github.com/fallrising/newclear/pull/1354) 的候選
`ecbaebc078c180dc85419b5ae65314746a96ccb6` 四項 checks 全部 success：

- [DeepSeek Harness lab](https://github.com/fallrising/newclear/actions/runs/52212032907)。
- [Project success contracts](https://github.com/fallrising/newclear/actions/runs/52212032895)。
- [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/52212032995)。
- [Workflow static validation](https://github.com/fallrising/newclear/actions/runs/52212032816)。

其後僅補文件／證據，仍須等最終候選 CI 通過後正常合併；最新狀態以 PR 為準。
合併後另於任務板補實際 merge SHA／時間。
