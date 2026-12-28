# M0 研究與文件交付證據

日期：2026-12-28（Asia/Singapore）。任務：T-0001。範圍與 AC 見 [SDD](../../SDD.md)，認領與交接見 [BOARD](../tasks/BOARD.md)。

## 來源與準備

- newclear 規範基準：`6a4934d261570ccf52f9047fc4be1837946752d5`；完整獨立 checkout，沒有改動他人工作樹。
- 共用交付／治理來源：`fallrising/desk@09aa008a66383c0326f08f9b1cc699e4b07afcf7` 的 `docs/delivery-and-handoff.md` 與 `docs/governance-contract.md`；本次明確 Draft-only 優先，沒有 merge 授權。
- GitHub app 搜尋 Zeabur 既有 issue／PR 未找到重複；新分支先用原子 tree/commit 及非 force、預期 head 檢查登記任務。
- 認領 commit：`26f1061c3dde80f5607164db9d1b81458e2fffaa`，已由 app 回讀 BOARD 內容。
- 上游 release／main／website refs 與完整三條安裝來源已讀；版本與 source links 見 [sources](../sources.md)。架構與安全由兩條唯讀研究交叉核對，最終由主導整合。

## 工具邊界與回復

終端最初 `git ls-remote` 回報 self-signed certificate chain；GitHub app 的 repo／file／refs 讀取與 branch／tree／commit 寫入皆可用。後來給 Git 指定 runtime 提供的 CA bundle 後，正常 TLS 驗證的獨立 clone 成功，沒有停用憑證驗證。

網站的 vps prompt 無法由網頁工具取得、直接 HTTP 讀取三份 Markdown 得到 403；改用官方 website 固定原始檔取得 vps／create-hosts 全文。newclear recursive tree 的 app 呼叫曾回 Transport closed；完整 clone 已補足本地索引驗證需要。這些限制不代表 repo 或網站內容不存在。

初次本地檢查指出 SUCCESS 的五個必填標題不符，以及環境缺 `opencc`；已修正文檔標題，並在 task 專用 venv 安裝與根 CI 相同的 `opencc-python-reimplemented==0.1.7`。沒有改檢查器或降低標準，重跑後通過。`PROJECTS.md` 由 `check_project_success.py --write-index` 生成，只新增此 lab 一列。

## 驗證分層

| 層次 | 狀態 | 證據／範圍 |
| --- | --- | --- |
| 來源查核 | passed | release/tag/branch、chart dependency、實際 RBAC/token、官方事件來源；非全量安全稽核 |
| 本地文件契約／導航 | passed | 完整 checkout，Python 3.12.16；`python3 scripts/check_indexes.py`：67 項 project success contracts、10 個 llms 檔，零錯誤 |
| Whitespace／公開邊界 | passed | `git diff --cached --check`、新增內容人工與敏感標記檢查；內容候選的 81 個本地 Markdown／reference 連結解析無缺檔，JSON 可解析 |
| 獨立內容審查 | passed | 覆蓋 lab 全部 19 檔、四個根導航／inventory 變更；兩項非阻擋發現已修正並回讀，沒有剩餘 findings，詳見下節 |
| GitHub CI | passed | 內容 commit `1673bcd385b70a2f18fd49131d240bbbdea57986`：[Project success contracts](https://github.com/fallrising/newclear/actions/runs/52323545829) 與 [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/52323545691) 均成功；此結果不冒充後續收尾 commit 的 CI |
| Commit／push／Draft PR／回讀 | passed | 認領與內容 commit 均為原子 tree／commit、非 force 預期 head 更新；app 回讀 refs／parents／tree，遠端 tree 與本地 staged tree 一致。[Draft PR #1360](https://github.com/fallrising/newclear/pull/1360) 為 open／draft／未合併 |
| 上游 build/test、chart 渲染、簽章／artifact bytes | not run | 本次來源研究，不執行上游與部署準備工具 |
| VPS／K8s／TLS／OIDC／RBAC／backup restore | not run | 尚無已選定、已批准的 runtime 目標 |
| 管理員建立 | not run | 無 bootstrap URL，未開啟任何連結 |

## 獨立審查與修正

獨立審查者為 `/root/zeabur_lab_review`。基準為內容 commit `1673bcd385b70a2f18fd49131d240bbbdea57986`，再定點回讀 security.md 的修正；結論為 PASS，沒有剩餘阻擋或非阻擋發現。覆蓋版本差異、來源、私網 DNS／TLS／OIDC、bootstrap 撤權、角色、失敗／恢復、批准邊界與可復用架構。此結論只涵蓋 M0 文件，不替代 CI 或 runtime 驗收。

- R1：原先 tools Pod 的「scoped token」措辭可能誤導為 project 降權 token。已明確寫出使用登入者當前 session token；預設 namespace 不代表降權，刪除 Pod／kubeconfig 也不撤銷已被取得的 token，並補固定 stable 原碼來源。審查者回讀確認後關閉。
- R2：重複的上游 prompt 差異章節已合併；保留重要限制與導航，移除對 scratch 副本的交付依賴。審查者回讀確認後關閉。

## 遠端交付與收尾

認領 commit：`26f1061c3dde80f5607164db9d1b81458e2fffaa`。內容 commit：`1673bcd385b70a2f18fd49131d240bbbdea57986`；其 tree `f2002d32e650f094d9fd3241895db16a09780974` 與本地 staged tree 相同。PR 建立後回讀確認 base 仍為 `6a4934d261570ccf52f9047fc4be1837946752d5`，draft=true、merged=false、mergeable=true。

內容 commit 的兩項 CI 已回讀 job／step 結果；既有 Python unittest、check_indexes、catalog PR description 與 llms validator 全部成功。本文與 SUCCESS／BOARD 的驗收狀態、security.md 定點修正由後續收尾 commit 送出；該精確 SHA、最新 CI 與遠端回讀結果記在 [Draft PR #1360](https://github.com/fallrising/newclear/pull/1360) 本文，避免提交內自我引用 SHA。

最終交付入口見 [BOARD](../tasks/BOARD.md) 與該 PR。工作樹有新檔時先加入 index，再執行既有檢查；生成的 PROJECTS 由原生工具重建，不手動修改。M0 通過後仍無 merge／deploy／release 授權，M1 所有 runtime AC 仍為 pending。
