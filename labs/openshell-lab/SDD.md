# OpenShell lab — M1 離線政策驗證

Owner 直接要求：若 newclear 尚無 OpenShell lab，就加入。
既有 Tool Broker 文件只有架構引用，本輪建立可重跑的獨立 lab，不改該平台或授權。

## 問題與範圍

使用官方 **OpenShell v0.1.14** CLI 的 `policy lint FILE`，驗證政策檔的欄位、靜態限制與錯誤回報。
release tag 固定 commit `7cccb5afd881b06427c0aa0f053f8e429befd348`。
只準備 Linux x86_64 musl 官方 CLI archive，不執行 installer、gateway、Docker 或 sandbox。

prepare 與 run 分開：前者下載固定 artifact 並核對官方 checksum；後者再次驗證 executable，
只把本地合成政策交給真 CLI，不下載、不連 provider、不重寫上游 validator。
binary cache 不提交到 Git；保留來源 lock、Apache LICENSE 與 upstream notices 連結。

## 驗收

| AC | Given / When / Then | 方法 |
| --- | --- | --- |
| AC-01 | Given 固定 release／checksum／授權，When prepare 或 run，Then 使用正確 executable，污染拒跑，不做全域安裝。 | artifact pin、內容檢查、負例 |
| AC-02 | Given 最小與明確受限的合成政策，When 真 CLI lint，Then 有效政策成功，無 gateway 也能執行。 | 正例各跑 default／不可達 gateway 兩種入口 |
| AC-03 | Given 缺欄位、未知欄位、root 身份、錯誤 filesystem／credential binding／endpoint 政策，When 真 CLI lint，Then 非零退出且有可核對診斷。 | 作者自建負例，不對真機套用 |
| AC-04 | Given 隔離的本機 fixture／HOME，When 重跑或驗證失敗，Then 結果可重現、資料可回收，不接入真設定或憑證。 | 重跑、拒跑、清理與報告檢查 |
| AC-05 | Given 完整 checkout，When 本機、CI、獨立審查與 PR 交付，Then 留下來源、真實結果與限制。 | repo gates、evidence、正常合併 |

## 資料與失敗

政策是合成 YAML，只用保留域名和範例路徑；不代表已取得實際檔案／網路權限。
每次 runtime 使用 fresh temporary HOME／XDG／工作區，child environment 不含 provider keys。
CLI 只執行 version／policy lint；每次呼叫有 timeout。指定不可達 gateway 是離線依賴負例，
不是建立真 gateway 或 network-deny OS 沙箱。

來源、prepare 或 assertion 失敗即非零；不自動追 latest、不繞過 checksum、不執行下載腳本。
JSON 報告不保留絕對暫存路徑、PID、帳號或秘密。

## 未驗範圍

lint 通過只表示這個版本的離線 validator 接受該政策，不證明 kernel／Landlock／seccomp、
network enforcement、provider credentials 注入、gateway／driver 或 sandbox lifecycle 已生效。
不執行 prover、真 agent、模型、付費 API、服務安裝、部署或 release。
後續若要 runtime enforcement，另在 disposable Linux environment 驗證，不以本輪 lint 代替。
