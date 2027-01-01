---
project: labs/jev-chat-jarvis-lab
purpose: 驗證決策助手的過期結果、投影政策與上游上下文合約
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-01
source_commit: 6a4934d261570ccf52f9047fc4be1837946752d5
---

# Jev Chat 工作流 Lab 成功契約

## 主線與範圍

依 [SDD](SDD.md) 與 [issue 1365](https://github.com/fallrising/newclear/issues/1365)，
建立離線合成工作流、固定上游 context 實驗與可選本地 decider 入口。
這是學習實驗，不是 macOS 聊天助手 fork 或 Gateway 安全邊界的完整實作。
不讀取／發送真實聊天，不呼叫雲端、不準備模型、不發布 usable tag。

## 驗收條件

| AC | Given / When / Then 摘要 | 狀態 | 證據／缺口 |
| --- | --- | --- | --- |
| AC-1 | Given Python 3.11+ 且無額外套件，When 執行離線 demo，Then 展示正常建議、拒絕、過期與讀回，JSON 保留合成標記。 | passed | Local evidence：`make demo` 六項 PASS、JSON 合成標記；test 15 |
| AC-2 | Given 舊快照或執行中的 provider，When 輸入、上下文或會話改變，Then 舊結果拒收，相同文字仍隔離不同會話。 | passed | Local evidence：tests 04–09，含執行中換 revision 和寫入前／後身分變更 |
| AC-3 | Given 不完整決策、未批准投影或非允許目的地，When 要求生成，Then 回 review 且零 provider 呼叫，合法呼叫只收到明確投影。 | passed | Local evidence：tests 01–03、10，含非法型別、巨大整數、NaN／Infinity 與紀錄不洩漏正文 |
| AC-4 | Given 固定上游原始檔，When 驗證來源並執行 context 案例，Then 原始 bytes 一致，引用、未知斷層與共同 8192 字元預算符合原碼行為。 | passed | Local evidence：三檔來源完整性及 tests 11–14 直接執行原始模組 |
| AC-5 | Given 使用者已準備的本地模型，When 明確執行 judge，Then 只以本地檔載入並輸出意圖分布與時間，缺目錄或依賴時明確失敗，不下載或外發。 | pending | Partial evidence：tests 16–20 驗證邊界和替身 loader；真模型、CPU／MPS 推論仍未執行 |
| AC-6 | Given 可交接的 Lab，When 從 README 與 SUCCESS 開始，Then 可找到命令、限制、來源、任務、測試證據、根 CI 與獨立審查。 | passed | 命令、限制、來源、根 CI 與獨立審查已齊；最終候選與合併證據見 [PR #1366](https://github.com/fallrising/newclear/pull/1366) |

## 啟動與驗證

從 [README](README.md) 的 `make demo`、`make check` 開始。
逐項證據與環境限制放在 [docs/evidence.md](docs/evidence.md)，任務進度在
[BOARD](docs/tasks/BOARD.md)。

## 現況與缺口

本頁建立於實作前，已依實際離線命令更新。20 個測試在 Python 3.12.16 通過；
真 decider 權重、真聊天、macOS UI、付費模型與部署均不在本輪證據內。
離線合成結果不能解讀為分類準確率或端到端模型延遲。

frontmatter 的 `source_commit` 是本輪讀取治理規範和建立工作樹的起始基準，
不是新增 Lab 已測候選的 commit；整合候選的實際 commit SHA、遠端 CI 與審查記錄以 [PR #1366](https://github.com/fallrising/newclear/pull/1366) 為準。

## 可用版本

`usable_tag: none`；保持 `mainline: incomplete`，直到必要驗收、審查及約定交付範圍完成。
2027-01-01 owner 已明確授權合併此離線 Lab；真模型 AC-5 仍 pending，不建立 release 或 usable tag。
