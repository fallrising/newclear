# newclear

`fallrising` 的公開技術作品集。這裡是這些專案的 canonical 位置——先前散落在數十個獨立 repository 的內容,已收斂至此。

給 LLM agent 的入口是 [`llms.txt`](llms.txt)：一次 fetch 取得全部專案索引，各專案自己的 `llms.txt` 再宣告 status、介面型態、entrypoint、auth 與機器可讀契約的位置。格式與必填欄位見 [agent-facing capability files](docs/specs/llms-txt.md)。目前已有 capability file 的是 `systems/clarkq`、`products/kith`、`systems/snail`、`products/goku`、`labs/iris-lab`；iris-lab 為 spec-only，其餘專案仍只有 README。

根目錄的 [GitHub Actions workflows](.github/workflows/) 是 monorepo 的 canonical CI entry points；component 目錄中保留的 workflow 是原始 repository 歷史，GitHub 不會將其當作 monorepo CI 執行。已接線 component 的範圍與驗證規則見 [Monorepo CI specification](docs/specs/monorepo-ci.md)。

## 怎麼讀這個倉庫

| 文件 | 用途 |
| --- | --- |
| [PORTFOLIO.md](PORTFOLIO.md) | 投入／休眠／收掉決策的**公開摘要**（權威在私人項目帳本）與**文檔檔位** |
| [docs/taxonomy.md](docs/taxonomy.md) | 頂層目錄分類規則（含 `specs/` ≠ 純文檔） |
| [docs/portfolio-doc-tiers.md](docs/portfolio-doc-tiers.md) | A/B/C/D 文檔深度政策與模板 |
| [MIGRATION.md](MIGRATION.md) | 收斂遷移紀錄 |

**文檔深度跟檔位走，不跟「有沒有目錄」走。** 只有 A 檔需要 `docs/quickstart.md`；C/D 禁止新開 tutorial。

**兩層。** 大需求的流程依據是 desk（https://github.com/fallrising/desk 的 docs/operating-method.md）§0，這裡不重述。本 repo 技術任務照 [AGENTS.md](AGENTS.md) 的技術任務合約管理。不要求 `Desk-Task`。見 [AGENTS.md](AGENTS.md)。

可選格式在 [docs/work-tracking](docs/work-tracking/README.md)，不是認領依據，也不等於可以 merge。舊任務紀錄在 [archive](archive/README.md)，不要照它做。

本 repo 是公開的：issue、PR、檔案與證據不得放私有內容、主機名稱、路徑或帳號。desk 的 repo 名稱與 `docs/operating-method.md` 這條路徑可以寫。

## 目錄

### 產品

| 路徑 | 說明 | 技術 | 文檔檔 |
| --- | --- | --- | --- |
| [`products/goku`](products/goku/) | 書籤 ingestion 與管理：CLI、API、MQTT consumer、Web UI | Go, SQLite, React | C |
| [`products/phark`](products/phark/) | Social stream deck：帳號、互動、搜尋、media、moderation | Spring, React, SQLite | C |
| [`products/kith`](products/kith/) | 人機群聊：人類與 LLM agent 同房、MCP、Codex sidecar | Cloudflare Workers, D1, React | A |
| [`products/hai-taskboard`](products/hai-taskboard/) | Human–AI delivery control plane（Work Graph / Fake-core） | Go, React | A |
| [`products/history-atlas`](products/history-atlas/) | 繁中歷史時空圖譜：上游分析與獨立實作 SDD；網站未實作 | 原生 JavaScript, SVG（規劃） | 未分級 |

### Gateway 與系統軟體

| 路徑 | 說明 | 技術 | 文檔檔 |
| --- | --- | --- | --- |
| [`gateways/edge-relay`](gateways/edge-relay/) | 通用反向應用通道與可插拔 ntfy/Bark 通知（SDD-only，未實作） | TypeScript、Workers、Durable Objects（規劃） | 未分級 |
| [`gateways/pokercase`](gateways/pokercase/) | Multi-provider LLM gateway（thinrouter） | Rust, SQLite | C |
| [`systems/agent-secrets`](systems/agent-secrets/) | HSM 概念的加密秘密 Store 與 Agent 受控憑證 Broker SDD；未實作 | Workers, KV, TypeScript（規劃） | 未分級 |
| [`systems/clarkq`](systems/clarkq/) | HTTP FIFO queue | Go | C |
| [`systems/snail`](systems/snail/) | RESP2 相容 in-memory data server | Rust | C |
| [`systems/ojbquay`](systems/ojbquay/) | Kafka-based messaging control/data plane | Java, Kafka, gRPC | C |
| [`systems/wotar`](systems/wotar/) | MQTT application-layer E2EE client | Python | C |
| [`systems/mkfk`](systems/mkfk/) | Kafka-inspired distributed log（教學／契約實作） | Go | B |

### 平台與應用

| 路徑 | 說明 | 技術 | 文檔檔 |
| --- | --- | --- | --- |
| [`platform/fanzloud`](platform/fanzloud/) | Cloud coding-agent platform 與 BYOS control layer | Rust | C |
| [`platform/agent-platform`](platform/agent-platform/) | 自託管多 agent 工作平台（OpenHands Agent Canvas 範本） | React, Python, PostgreSQL, Cocoon | A |
| [`platform/agent-workforce`](platform/agent-workforce/) | 跨產品數位工作者：M1 離線核心與有界 M2 原生 adapter；完整 M2／跨產品整合仍有缺口 | Python、SQLite；可替換 adapters | A |
| [`platform/dim-gate`](platform/dim-gate/) | CMDB 核心企業運維自助平台前端（demo） | React, TypeScript | A |
| [`platform/spring-pool`](platform/spring-pool/) | 單人版本化腳本庫與 runbook 編排；不執行腳本（開發中） | Hono, Rust/Wasm；Workers, D1 | A |
| [`platform/cloud-lab`](platform/cloud-lab/) | 個人CF工具整合入口：固定node-health歷史閉環、Access看板與bot；既有工具盤點及重複判定已整理，inventory報告adapter已上線，4個Worker用途已對照；多VPS唯讀agent來源與設計已整理；[能力與期限對帳](platform/cloud-lab/docs/portfolio-capability-audit.md)區分歷史交付與當前未知。主線未完成、當前授權另見元件SUCCESS | Workers Web APIs、D1、Python、原生網頁 | 未分級 |
| [`platform/edge-ops`](platform/edge-ops/) | Cloudflare 主機監控、受控作業與可選初始化（SDD + M0 契約層，無部署） | TypeScript, Go；Workers, D1, DO, R2, React（規劃） | A |
| [`platform/signal-hub`](platform/signal-hub/) | 個人事件中樞／戰情室：CloudEvents 事件庫、規則生成指標看板、訂閱投遞（M3 runtime） | Go, SQLite, React | A |
| [`platform/ice-maker`](platform/ice-maker/) | Local-first 個人工程知識編譯器 | Python | A |
| [`platform/local-ocr-services`](platform/local-ocr-services/) | 可自託管 CPU-first OCR HTTP services | Python, Docker | B |
| [`platform/prism`](platform/prism/) | Storage-pluggable observability compatibility layer | Go | C |
| [`apps/loom`](apps/loom/) | AI-native canvas / terminal / document workspace | Tauri, Rust, React | C |
| [`apps/flowshot`](apps/flowshot/) | Local-first 嚴格唯讀 Markdown annotation desktop app | Python, TS | C |
| [`apps/cloudform`](apps/cloudform/) | Terraform-schema-driven cloud provisioning form designer | TypeScript, Java | D |
| [`apps/cms-scaffold`](apps/cms-scaffold/) | 可重複使用的 CMS kernel（API + Front/Back/Admin） | Java, React, PostgreSQL | C |
| [`tools/codex-usage`](tools/codex-usage/) | Agent Usage 統一唯讀總覽：重用 Codex／Claude 來源，分清訂閱額度、本機統計與 API 支出 | Python, Codex App Server | A |
| [`tools/gameplay-pattern-catalog`](tools/gameplay-pattern-catalog/) | 以 Gameplay Atlas 公開快照為分母的繁中設計模式筆記、來源 manifest 與靜態網站（Draft，未部署） | Python、原生 JavaScript | 未分級 |
| [`tools/motion-prompt`](tools/motion-prompt/) | 繁中／英文動態術語圖鑑：120 項動畫、雙語搜尋與提示詞複製（待 owner 驗收） | 原生 JavaScript, Canvas | 未分級 |
| [`tools/streaming-converter`](tools/streaming-converter/) | FFmpeg HLS conversion 與 web player | Bash, FFmpeg | D |

### 契約、範例與實驗

| 路徑 | 說明 | 文檔檔 |
| --- | --- | --- |
| [`labs/codex-linux-worker-lab`](labs/codex-linux-worker-lab/) | Linux Codex Worker：Remote SSH 基線、headless 配對研究與唯讀預檢（真實宿主待驗） | 未分級 |
| [`labs/agent-engineering-lab`](labs/agent-engineering-lab/) | Claude Code、Codex、ChatGPT 共用 repo 研究任務及離線證據檢查，真實宿主待驗 | 未分級 |
| [`labs/noca-lab`](labs/noca-lab/) | 固定 NVIDIA NOCA 的 Codex 整合研究與真 Lite CLI 本機協定實驗；合成 controller，未驗真桌面／模型 | 未分級 |
| [`labs/learning-dashboard-design`](labs/learning-dashboard-design/) | 三款學習儀表板、規格描述模板、知識樹與可攜 HTML 實驗 | 未分級 |
| [`labs/unkernel-lab`](labs/unkernel-lab/) | unkernel 離線 Linux 工作區、快照與過期任務拒收實驗方案（未實跑） | 未分級 |
| [`labs/zeabur-oss-lab`](labs/zeabur-oss-lab/) | Zeabur OSS 固定來源研究、內網 VPS 操作手冊與驗收設計；未部署 | 未分級 |
| [`specs/fleet`](specs/fleet/) | **可執行**的 Fleet Catalog（`fleet.yaml`、Compose、agents、Cloudflare）。路徑在 `specs/`，但內容是系統元件／公開契約，**不是**根目錄文檔。見 [taxonomy](docs/taxonomy.md)。 | B |
| [`examples/bite-pi`](examples/bite-pi/) | Pi agent 公開示範 | D |
| [`labs/anneal-lab`](labs/anneal-lab/) | Rust 配額契約與 Lean 證明的技術計劃（未實跑） | 未分級 |
| [`labs/gemini-demolab`](labs/gemini-demolab/) | 固定 Gemini DemoLab 四技能與完整原碼、繁中使用指南及離線來源驗證；真模型／生圖未驗 | 未分級 |
| [`labs/middleware-observatory`](labs/middleware-observatory/) | Kafka／Redis／MySQL 六情境的互動教學觀測室（首版候選，未部署） | 未分級 |
| [`labs/portless-lab`](labs/portless-lab/) | 固定 Portless 的本地命名路由、換 port 與 Git worktree 實驗；M1 本機 HTTP 實驗已驗收 | 未分級 |
| [`labs/alma-lab`](labs/alma-lab/) | 固定 Alma 原碼的 headless CLI、subagent budget 與訊息狀態合併離線實驗；未啟動完整 App | 未分級 |
| [`labs/deepseek-harness-lab`](labs/deepseek-harness-lab/) | 固定 DeepSeek Harness 原碼的工作結算、bounded output 與 atomic storage 離線實驗；完整 harness 未驗 | 未分級 |
| [`labs/openshell-lab`](labs/openshell-lab/) | 固定官方 OpenShell CLI 的離線政策 lint 正負例；未啟動 gateway／sandbox | 未分級 |
| [`labs/cydrive-lab`](labs/cydrive-lab/) | 固定 CyDrive 的 Web UI／WebDAV 本機試用與資料完整性缺陷重現；未連 Telegram | 未分級 |
| [`labs/agent-office-lab`](labs/agent-office-lab/) | 本地優先的三 provider Office 實驗：OpenCode 原生任務已驗證，完整 MVP 待完成 | 未分級 |
| [`labs/ascii-mmo-seed`](labs/ascii-mmo-seed/) | local-only browser ASCII/glyph 多人 RPG seed：採集、打 slime、craft potion、聊天、SQLite 恢復 | 未分級 |
| [`labs/memvid-lab`](labs/memvid-lab/) | 固定 Memvid 的 11 類場景＋PDF／語意／CLIP／Whisper（15 項實跑通過並已合併；繁中筆記實測不建議直接採用） | 未分級 |
| [`labs/token-economizer-lab`](labs/token-economizer-lab/) | 真 TokenEconomizer 固定版本 hooks／CLI 離線實驗；合成 traces、無 provider 呼叫 | 未分級 |
| [`labs/graphify-lab`](labs/graphify-lab/) | Graphify 開發場景、固定參考程式碼與索引單份共用實驗 | 未分級 |
| [`labs/guacamole-lab`](labs/guacamole-lab/) | Apache Guacamole 私網遠端工作台：本機容器、SSH／VNC fixture、權限與持久化驗證；真實 VM／手機待驗收 | 未分級 |
| [`labs/bee-swarm`](labs/bee-swarm/) | AI 角色協作 workflow 模擬（歷史） | D |
| [`labs/aweshore`](labs/aweshore/) | 個人筆記／PKM 早期嘗試（已停止） | D |
| [`labs/eru-vps-mvp`](labs/eru-vps-mvp/) | Project Eru 四機 VPS MVP 實驗 | A |
| [`labs/open-compute`](labs/open-compute/) | 固定版本的私有 Workers runtime 實驗：SDD、Worker／D1／Workflow 正常重啟驗收 | A |
| [`labs/openmmo-lab`](labs/openmmo-lab/) | 固定版本 MMORPG 試跑工具與驗收 runbook（runtime 待驗） | A |
| [`labs/mithril-research`](labs/mithril-research/) | Mithril Redis Cluster proxy：固定版本研究與驗證設計（runtime 待驗） | A |
| [`labs/zircon-godot`](labs/zircon-godot/) | 傳奇 3 Godot/C# fork 的固定版本研究、SDD 與分階段學習實驗（runtime 未驗證） | A |
| [`labs/pg-jev-router`](labs/pg-jev-router/) | pg-jev 輸入判斷、攔截與模型分流實驗；真 extension + 合成 provider | A |
| [`labs/jev-chat-jarvis-lab`](labs/jev-chat-jarvis-lab/) | Jev 聊天助手的來源固定與離線工作流實驗：上下文、過期結果、政策與讀回；本地模型實測待補 | 未分級 |
| [`labs/browser-fingerprint`](labs/browser-fingerprint/) | Go mock CRUD 與瀏覽器設備／操作觀測，支援私人 Quick Tunnel | 未分級 |
| [`labs/iris-lab`](labs/iris-lab/) | 固定 Iris／模型版本的原生生圖實驗 SDD、教學與平台研究；runtime 未實作 | 未分級 |
| [`labs/m4-seat`](labs/m4-seat/) | M4 Max 48GB MacBook Pro 的單人推論座位方案；無 runtime | 未分級 |
| [`labs/tiny-tactics`](labs/tiny-tactics/) | 三兵種、五回合的單人自走棋 | 未分級 |
| [`labs/gamecraft-study`](labs/gamecraft-study/) | 以 Cinderwatch 為首個研究，實作 Godot 石渡鎮與可玩章節〈溪林失蹤者〉；另有共用素材的離線預覽 | 未分級 |
| [`labs/retro-economy`](labs/retro-economy/) | 原創復古 RPG 的小鎮經濟、職業分工與交易玩法 SDD；未實作 | 未分級 |
| [`labs/handwired-learning`](labs/handwired-learning/) | 普通 JS 與固定數值圖對照的入門實驗 SDD；未實作 | 未分級 |
| [`labs/teardown-learning-lab`](labs/teardown-learning-lab/) | teardown 方法抽取與可驗證互動教具 SDD；首題為一般 queue ACK gap／冪等，僅方案 | 未分級 |

### 已封存工具

[cc-quota](tools/cc-quota/) 已封存；既有資料由 Agent Usage 唯讀接入，歷史來源與相容入口保留。

### 外部參考

| 路徑 | 說明 |
| --- | --- |
| [`refs/`](refs/INDEX.md) | 別人寫的 repository 與 preservation forks 的索引（非自有產品） |

## 授權

根目錄為 MIT。個別子專案若採用不同授權,以該目錄下的 `LICENSE` 為準
（目前:`systems/ojbquay` 與 `specs/fleet` 為 Apache-2.0）。

## 相關 repository

- **`kernel`**（private）— 私有的技術專案:VPS/fleet 基礎設施、個人工作流、agent 交付協定
- **`knowledge-base`**、**`doc_analysis_study`**（private）— 獨立的知識來源與研究輸出

## 項目完成度與可用版本

[PROJECTS.md](PROJECTS.md) 列出各項目用途、Category、主線狀態、可用版本及盤點更新日。驗收方法見[共用規範](docs/project-success.md)。
