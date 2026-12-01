# thinrouter 架構與請求生命週期

## 最終目標

讓 Pi 或其他可替換的客戶端負責互動、團隊編排和本機工具；thinrouter 統一處理入口驗證、模型路由、上游協定與用量記帳。客戶端只需 gateway key，不必持有上游憑證。使用者可選具名路由，也可用 `connection/model` 指定帳號連線與模型。對已驗證的 **Pi → 顯式 Antigravity Chat 串流**，每次只走指定目標：遇錯不重送、不換帳號或 provider，也不改用付費 API key。

[Goals & Progress](GOALS_AND_PROGRESS.md) 說明產品方向；[SUCCESS](../SUCCESS.md) 是正式驗收契約、[離線演練](OFFLINE-WALKTHROUGH.md) 是操作入口。本頁描述現有架構，不是所有客戶端或上游的支援承諾。

## 1. 元件、角色與信任邊界

```mermaid
flowchart LR
    U[使用者] --> P[Pi 或其他客戶端]
    P <-->|本機工具呼叫與結果| T[客戶端工具]
    P <-->|gateway key 加請求與串流| I
    O[操作員] -->|獨立 admin 驗證| A
    subgraph G[Layer A：thinrouter]
        I[推論 API] --> R[路由與協定轉接]
        A[管理 API 與 UI] --> S[(SQLite：設定與用量)]
        R <-->|讀取連線；保留及結算 attempt| S
    end
    R <-->|上游請求與串流| H[HTTP 上游，如 Antigravity]
    R <-->|本機程序輸入與事件| C[CLI 轉接，如 Claude Code]
    C <-->|CLI 自己的登入狀態| V[該 CLI 的服務]
```

| 元件 | 擁有的責任／資料 | 不負責 |
|---|---|---|
| Pi／Layer B | prompt、對話、工具授權與結果；可選做多代理協作 | 上游登入、憑證、gateway 記帳 |
| thinrouter 推論面 | gateway 驗證；解析模型；將請求／串流轉成適用協定；觀測及記帳 | 此 Pi 路徑不執行 Pi 的工具，也不管理多代理工作流 |
| thinrouter 管理面 | 管理連線、路由、gateway keys；檢視／匯出用量 | 不使用推論 gateway key 作為 admin 憑證 |
| HTTP／CLI 轉接 | HTTP 連線可由 gateway 管理 API key 或匯入 OAuth；Claude Code 轉接使用本機 CLI 自己的登入狀態 | 不把上游憑證或 CLI 登入資料交給 Pi |
| SQLite | 保存 gateway 設定、連線及已觀測的 attempt 資料；受保護的機密欄位使用本機 secrets key | 不代表供應商帳單，也不是 Pi 的工具執行紀錄 |

推論入口包含 `/v1/chat/completions`、`/v1/messages`、`/v1/responses`，`/v1/models` 提供模型清單。`/admin` 和 `/admin/api/*` 是管理面。入口存在不等於每個 provider 支援每種協定與工具組合；見 [客戶端設定](CLIENTS.md)、[相容性矩陣](portfolio-client-parity.md)、[供應商](PROVIDERS.md) 與 [安全邊界](security.md)。

## 2. 資料流：設定、推論、帳本分開

```mermaid
flowchart LR
    O[操作員設定] -->|連線 名稱 路由及模型| S[(設定)]
    P[Pi 請求] -->|gateway key 加 model 及對話| G[thinrouter]
    S -->|選定連線與上游模型| G
    G -->|該連線認證 加模型及內容| A[Antigravity]
    A -->|SSE 內容 終態及可選原始用量| G
    G -->|Chat SSE 文字或相關聯的工具呼叫| P
    G -->|request 與 attempt 身分 選定目標 終態 用量| L[(SQLite usage ledger)]
    L --> J[管理 API 與 CSV]
```

- 上游 project 可來自已保存的連線資料，或在需要時解析／探索；探索與更新憑證不算推論，也不產生推論 attempt。
- **HTTP 200 不等於語意成功。** 原生 Antigravity 串流在送出終態前結算 attempt；缺少有效終態的 EOF 不發成功終態。未觀測用量保持 `null` 而非 `0`；此路徑成本保持 `null`。管理 JSON／CSV 讀同一帳本，不重新推算原始用量。
- 工具宣告、參數與結果是推論內容，會經由 gateway 送往選定上游；上圖不表示工具讀出的內容會留在本機。gateway 對呼叫 ID 與結果的檢查是當次 transcript 的關聯檢查，**不是**跨請求驗證歷史真偽。

## 3. 循序圖：Pi 單次 `read` 來回

```mermaid
sequenceDiagram
    participant P as Pi CLI
    participant G as thinrouter
    participant D as SQLite usage ledger
    participant A as Antigravity
    participant T as Pi 本機 read 工具
    P->>G: Chat SSE：connection/model 和單一工具宣告
    G->>D: 保留 attempt 1，記錄選定連線與模型
    G->>A: streamGenerateContent?alt=sse
    A-->>G: 一個帶 ID 的未簽署 functionCall
    Note over G: 暫存呼叫，等合法 STOP 才釋出
    A-->>G: 有效 STOP
    G->>D: 結算 attempt 1
    G-->>P: tool_calls：原 ID、名稱及參數
    P->>T: 依客戶端工具權限執行一次
    T-->>P: fixture 文字
    P->>G: 同一 connection/model，帶原呼叫及相鄰對應結果
    G->>D: 保留 attempt 2，仍是同一連線與模型
    G->>A: 對應 functionResponse，此次禁用新工具呼叫
    A-->>G: 文字及有效 STOP
    G->>D: 結算 attempt 2
    G-->>P: 最終文字及 stop
```

若 upstream 在有效 `STOP` 前斷流，暫存呼叫不會交給 Pi 執行。如果第二次請求帶錯誤 ID 或缺少相鄰結果，該工具 transcript 會在上游 dispatch 之前被拒絕。此切片不支援簽署呼叫、無 ID 呼叫、多工具或平行工具；同一目標由 Pi 在每次請求明確指定，不是 gateway 替客戶端維持跨請求黏著。

## 4. 流程圖：路由決策與終態

```mermaid
flowchart TD
    Q[收到請求] --> K{gateway 驗證通過？}
    K -->|否| E[拒絕；不送上游]
    K -->|是| R{先比對具名 route}
    R -->|命中| N[使用 route 設定的目標與策略]
    R -->|未命中| M{connection/model 格式？}
    M -->|否| B[裸連線名稱使用 default_model；找不到則拒絕]
    M -->|是| X[解析單一啟用連線及指定模型]
    X -->|無有效連線| E
    X -->|目標有效| A{Antigravity 加 Chat 串流？}
    A -->|否| L[走該協定原有轉接]
    A -->|是| V{是否通過此原生入口檢查？}
    V -->|否| E
    V -->|是| D[保留 attempt 並單次送出；無重送或 fallback]
    D --> F{觀測到有效終態？}
    F -->|是| S[依終態結算；送對應 finish reason]
    F -->|否| H[失敗或取消結算；不造成功及用量]
```

具名路由依自身設定使用 fallback 或 round-robin，與此顯式原生路徑不同。`connection/model` 仍先經**完整具名路由比對**；若想明選連線，避免建立同名路由。成功終態依實際回應可為 `stop`、`length` 或 `tool_calls`；循序圖僅展示工具與最後 `stop`。其他路徑的相容模式和結算證據請回到 [SUCCESS](../SUCCESS.md)。

## 已驗證範圍和下一道門檻

- [封閉離線報告與重現方式](ANTIGRAVITY-OFFLINE.md)：Pi 1.7.0 / Node 24.14.0、真實 gateway、合成 loopback 上游。涵蓋 [#1289](https://github.com/fallrising/newclear/issues/1289) 文字／斷流、[#1293](https://github.com/fallrising/newclear/issues/1293) 一次 `read` 往返，以及 [#1300](https://github.com/fallrising/newclear/issues/1300) 同帳號換模型、同模型換帳號與記帳比對。雙帳號矩陣使用文字，不是跨帳號工具測試。
- [#700](https://github.com/fallrising/newclear/issues/700) 仍需最新 Grok／OpenCode／Antigravity 的上游證據、實際 Claude 客戶端工具／錯誤／取消、Cursor AC-04 與 AC-17 範圍決定，以及真實 SIWC 登入／更新與 Responses namespace 工具驗收。先明列版本、帳號／模型、呼叫上限與清理計畫；本圖與合成測試不構成真實上游驗收。
- 實作入口：[路由解析](../src/resolve.rs)、[推論分派](../src/proxy.rs)、[原生請求與 transcript](../src/agy.rs)、[SSE 轉換與結算](../src/agy_stream.rs)、[存放與匯出](../src/store.rs)。

不在本架構範圍：MITM、跨裝置雲端同步、完整 9router registry UI、`9router.db` 相容，以及由 thinrouter 內建 Layer B 工作流。
