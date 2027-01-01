# NOCA 對 Codex 的作用

## 固定研究版本

本文件依 `NVIDIA/NOCA@3e901c089916543881f0ca2b10014e2e4ef0be1e`，
不是對未來版本或所有 Codex 產品介面的保證。
NOCA 是研究 computer use 的實驗工具組：Go CLI 管理資源與任務，Python agent
提供規劃／執行／評估，target services 提供實際電腦操作介面。
OpenShell 是 agent 的外層 sandbox；target 電腦與 agent sandbox 分離。

```mermaid
flowchart LR
    U[操作人或外部 agent] --> N[NOCA CLI / task 管理]
    N --> A[OpenShell 內的原生 agent 或 Codex CLI]
    A --> S[目標電腦 HTTPS controllers]
    S --> C[桌面 / 瀏覽器 / 終端機]
    A --> R[Host model router]
    R --> M[設定的模型端點]
```

## 三條路徑

| 路徑 | 誰決定動作 | 操作方式 | 本 lab 的證據 |
| --- | --- | --- | --- |
| Native agent | NOCA planner／executors；assessor 評估證據 | computer、browser、terminal profiles | 原碼與文件研究，未執行完整 agent |
| Codex harness | 被 NOCA 啟動的 Codex CLI 自行規劃 | shell 呼叫 `noca-computer`、`noca-browser`、`noca-terminal`、`noca-service` | 原碼與文件研究，未執行 Codex binary／image |
| Lite | 人、腳本或外部 agent | `lite-start/request/status/terminate` 直接連 target service | 真上游 CLI 對合成 HTTPS controller 的本機實驗 |

Native planner 的多模型設定不會控制 Codex 內部規劃。
Codex 整合在這個版本安裝 `@openai/codex@0.162.1`，
需要自己 build `noca-codex:local`，再用 `noca sandbox create --codex`。
它使用 Responses API；僅支援 Chat Completions 的端點不等於可用的 Codex provider。

## 擴充的是操作通道

模型的理解／規劃能力與 agent 可用工具是兩個維度。NOCA 可以讓能呼叫 shell 的
agent 接上截圖、AX tree、滑鼠、鍵盤、瀏覽器與目標終端機；模型仍需讀懂觀察、
選對動作並驗證結果。它沒有附帶模型權重，也不會因安裝而提高模型的視覺理解能力。

| 需求 | 適配判斷 |
| --- | --- |
| Codex CLI 只有 shell，需要操作桌面程式 | 可補上操作通道，值得做 disposable target 試驗 |
| 已有 computer use，需要自建機器、多 VM、持久紀錄 | 重點是部署與實驗管理；不應只以是否能點擊比較 |
| 只改程式與跑測試 | NOCA 整套資源管理通常多餘 |
| 外部 agent 想自己控制每一步 | 可用 Lite，不必再加一層 NOCA 模型規劃 |
| ChatGPT／受管 Codex 對話想新增本機權限 | clone repo 不會自動註冊工具或跨越宿主授權邊界 |

Codex 的 shell 在 agent sandbox；`noca-terminal` 的命令才在 target 上。
這條 Codex 整合是 CLI wrappers → HTTPS controllers，並非一個即裝即用的 MCP server。
NOCA 另外能消費 MCP servers；這是不同方向的擴充，不應混淆。

## 兩個容易誤讀的介面

Lite 的 `lite-tools` 來自 `lite.py` 內靜態 `ROUTES`；不是 live OpenAPI discovery。
Codex 的 `noca-service` 才會讀取 live schema 後驗證 method／path／parameters。

Lite 的 `lite-request` 收到 HTTP422 等服務回覆時，可以是 exit0、`ok:true`，
實際錯誤在 `data.status_code` 與 `data.body`，`lite-status.error_count` 也會增加。
Codex wrapper 有自己的 structured failure／非零退出碼語意，不能用 Lite 的結果推論它。
任何 adapter 都應分開判讀 transport、HTTP、業務結果與實際產物。

## 權限與紀錄

NOCA native agent 的 approval、Codex 自身 approval 與 OpenShell 外層限制不是同一層。
固定版本 Codex harness 的預設為 `approval_policy="never"`、
`sandbox_mode="danger-full-access"`；保護依賴外層 OpenShell、controllers 與 target 權限。
因此完整試驗應用 disposable target，不直接借用真工作桌面或其登入資料。
本 lab 不更改這些設定，也不以本機 mock 驗證它們。

Lite audit 會依欄位名稱等規則遮罩 request；文件明示它不保證擦除自由文字中的
所有 configured secret。Response bodies 不寫入 Lite request store。
公開 evidence 只保留合成摘要，不提交 SQLite、私鑰、任意命令輸出或原始對話。

## 權威來源

- [README](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/README.md)
- [Agent architecture](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/agent/docs/architecture.md)
- [Codex harness](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/3p_agents/codex/README.md)
- [Codex runtime skill](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/3p_agents/codex/skills/noca-runtime/SKILL.md)
- [Lite guide](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/agent/docs/guides/lite.md)
- [Lite implementation](https://github.com/NVIDIA/NOCA/blob/3e901c089916543881f0ca2b10014e2e4ef0be1e/agent/src/noca_agent/lite.py)
