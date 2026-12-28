# M1 驗證紀錄

日期：2026-12-28。範圍是固定 skills／原碼、繁中導覽、離線核對與專案內複製。
實作 commit：[`8ff769e35f4b1c5df0fb81eb7f230bd32cced5c5`](https://github.com/fallrising/newclear/commit/8ff769e35f4b1c5df0fb81eb7f230bd32cced5c5)。
來源基準：newclear `6a4934d261570ccf52f9047fc4be1837946752d5`；
上游 `google-gemini/demolab@19edd061dae1c4d792928177b7b8a16f0de8e7b6`。
上游 tree 與所有原檔透過 GitHub app 讀取，22 檔的 Git blob SHA、大小與 mode 逐一比對；未執行上游腳本來取得來源。

## 本地檢查

環境：Linux、Python 3.12.16、Node.js 24.24.0、GNU Make 4.4.1。以下命令除另註外，cwd 為 repository 根目錄。

| 檢查 | 命令／方法 | 結果 |
| --- | --- | --- |
| 完整快照與 skill/plugin 契約 | `python3 labs/gemini-demolab/scripts/verify_snapshot.py` | passed；22 檔、177,801 bytes、4 skills |
| Lab 完整離線 gate | `make -C labs/gemini-demolab check` | passed；3 個 Python AST、2 個 Node `--check`、9 個 unittest |
| 污染負例 | 同上 unittest | passed；等長改字、缺檔、額外隱藏檔、檔案／目錄 symlink、exec mode、無效 JSON、逃逸路徑均拒絕；原始快照核對後 bytes 不變 |
| README 真正複製區塊 | 擷取 `offline-copy:start/end` 內的 Bash，於含空白的暫存目標路徑執行 | passed；4 skills × 3 目錄（`.agents/skills`、`.claude/skills`、`.gemini/skills`）共 12 次完整複製 |
| 安裝原件／授權／來源保留 | 逐一比較複製前後所有 bytes 與 exec mode，另核對 LICENSE 與 lock 副本 | passed；scripts/references 一併保留 |
| 不覆寫同名技能 | 對上述 12 個目標重跑同一 README 區塊 | passed；全部回傳非零且已裝內容不變；額外測試 dangling symlink 亦拒絕 |
| Python helper CLI | `python3 labs/gemini-demolab/vendor/demolab/skills/research-visuals/scripts/nb3.py --help` | passed；只顯示參數，未要求 key 或呼叫 API |
| 根索引 | `python3 scripts/check_indexes.py` | passed；67 project contracts、9 llms、0 errors；以 task venv 的 opencc-python-reimplemented 0.1.7 補足既有 catalog 依賴後重跑 |
| Workflow 靜態驗證 | `python3 .github/scripts/check_workflows.py --cache-dir <task-cache>` | passed；actionlint 1.7.12，52 個根 workflow；使用官方固定 archive 與 SHA256 |
| whitespace | `git diff --cached --check` | passed；上游 LICENSE 原始末尾空行採單檔 attribute，詳見下段 |

README 複製驗證只證明檔案搬運與保留規則，**不是** Codex／Claude／Gemini CLI 的真 session 技能發現驗證。
快照核對使用經審查的 lock；`tree_sha` 是來源紀錄，離線工具沒有再從遠端驗證 commit，也沒有宣稱是惡意程式掃描。

## CI 與獨立審查

獨立 reviewer 結論 **ACCEPT**：重跑 lab gates 與 helper help，將上游 app tree 與全部 blobs 比對，
另由實際 vendor bytes／mode 重建 Git tree，精確等於 `8859a76b45dfc758b32e7f442a2602849db7748f`。
README 的模型、依賴、重試與 QA 差異已對原碼覆核。
已建立 [Draft PR #1361](https://github.com/fallrising/newclear/pull/1361)，初次 head 為上述實作 commit；實作 commit 的四項 GitHub Actions 均為 success。
後續 commit 僅更新證據、任務與 source_commit，程式與固定原檔不變。本次不合併、不 deploy、不發 tag。

### 實作 commit 的 CI

以下 runs 對應 `8ff769e35f4b1c5df0fb81eb7f230bd32cced5c5`，全部 completed / success：

| Workflow | 結果 | Run |
| --- | --- | --- |
| Gemini DemoLab offline checks | success | [52325415324](https://github.com/fallrising/newclear/actions/runs/52325415324) |
| Project success contracts | success | [52325415128](https://github.com/fallrising/newclear/actions/runs/52325415128) |
| llms.txt CI | success | [52325415230](https://github.com/fallrising/newclear/actions/runs/52325415230) |
| Workflow static validation | success | [52325415133](https://github.com/fallrising/newclear/actions/runs/52325415133) |

文件收尾 commit 會再次觸發 gates；最終 head SHA 與其 CI run 保存於 [PR #1361](https://github.com/fallrising/newclear/pull/1361) 描述和 Checks。
這裡保留實作 commit 的歷史結果，不把較早 run 冒充後續 commit 的測試。

## 未執行的驗收

| 項目 | 狀態與原因 |
| --- | --- |
| 宿主真模型載入、研究品質、前端輸出品質 | not run；此次整理技能供後續選用，未開各宿主模型 session |
| `npx skills`、Gemini skills／marketplace 安裝 | not run；文件按官方說明查核，主要複製路徑已另實跑 |
| `npm ci`、Playwright browser 安裝、sharp 實際處理 | not run；此次不安裝上游相依，僅 Node 語法檢查 |
| Gemini Interactions API 與模型生圖 | not run；沒有使用 key 或付費 API，帳戶權限、可用性、費率未驗 |
| 視差網站與無障礙端到端 | not run；上游是技能和 helper，沒有既成網站可供本輪驗收 |

## 保留上游 LICENSE 的格式

首次 `git diff --cached --check` 回報原始 LICENSE 第 202 行末尾空白行。
為保留固定上游 bytes，lab `.gitattributes` 僅對 `vendor/demolab/LICENSE` 設 `whitespace=-blank-at-eof`。
主導與獨立 reviewer 各自在真正的暫存 Git repo 驗證：原始 EOF 空行通過、同 LICENSE 的 trailing spaces 仍拒絕、第一方 README 的 EOF 空行仍拒絕。
完整原命令重跑通過，LICENSE hash 不變；沒有排除整個 vendor 或隱藏 diff。

## 工具通道與回復

最初終端 `git clone https://github.com/fallrising/newclear.git` 因 `SSL certificate problem: self-signed certificate in certificate chain` 失敗。
GitHub app 已確認 repository 讀寫權限，並成功建立獨立工作分支。
終端指定環境既有的可信 CA bundle 後，完成全部 13,985 個 tracked files 的 checkout；未關閉憑證驗證。
後續索引檢查使用完整 checkout，沒有把部分檔案下載描述為全量驗證。

終端 push 回報 `fatal: could not read Username for 'https://github.com': No such device or address`。
改用已驗證寫入權限的 GitHub app：以最新 main tree 為基準一次建立 41 檔變更的 tree，
回傳的 tree `ca3351c9d65512035a54a69fb803f8532b7c88da` 與本地已驗證 tree 完全一致。
再建立 commit，以 `expected_sha` 與 `force:false` 更新工作分支；回讀 ref、README、lock，
並透過終端 fetch 核對兩份完整 tree 無差異。沒有直接更新 main 或 force push。
