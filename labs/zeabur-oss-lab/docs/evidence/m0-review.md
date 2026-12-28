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
| Whitespace／公開邊界 | passed | `git diff --cached --check`、新增內容人工與敏感標記檢查；77 個本地 Markdown 連結解析無缺檔，JSON 可解析 |
| 獨立內容審查 | pending | 預定審查版本差異、來源、runbook、安全／批准邊界 |
| GitHub CI | pending | 待 Draft PR 建立後記錄實際 run |
| Commit／push／Draft PR／回讀 | pending | 認領完成；完整文件候選尚在整合 |
| 上游 build/test、chart 渲染、簽章／artifact bytes | not run | 本次來源研究，不執行上游與部署準備工具 |
| VPS／K8s／TLS／OIDC／RBAC／backup restore | not run | 尚無已選定、已批准的 runtime 目標 |
| 管理員建立 | not run | 無 bootstrap URL，未開啟任何連結 |

最終 SHA、PR 與 CI 以 [BOARD](../tasks/BOARD.md) 的交付紀錄與該 PR 為準。工作樹有新檔時先加入 index，再執行既有檢查；生成的 PROJECTS 由原生工具重建，不手動修改。
