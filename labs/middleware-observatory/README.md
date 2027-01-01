# Middleware Observatory · 中間件觀測室

把中間件的「元件拓撲、資料流、狀態轉移與故障原因」放在同一個可操作畫面。第一批包含 **Kafka、Redis、MySQL**，共用播放器、觀測面板與事件時間線。

**首版候選，Draft PR 驗收中；文檔檔位未分級、無 usable tag、未部署。** 驗收以 [SUCCESS](SUCCESS.md) 和[實測紀錄](docs/verification.md)為準。

## 立即啟動

需要 Node.js 24。啟動與模型測試沒有第三方 runtime dependencies：

```sh
cd labs/middleware-observatory
npm start
```

開啟 <http://127.0.0.1:4173>。命令先建立 `dist/` 再啟動僅綁定 loopback 的靜態伺服器；`Ctrl-C` 停止。若連接埠已使用，可執行 `PORT=4174 npm start`。

1. 選中間件與情境，先猜「先想一想」的問題。
2. 用「下一步」推進，或播放後暫停。
3. 點選機櫃，查看元件資料與責任；右側解釋因果與 before／after。
4. 點事件時間線回到過去，再用「自由操作」改變後續走向。
5. 重設回到引導情境，或匯出本次 JSON 操作紀錄。

URL hash 保存中間件／情境，例如 `#mysql/commit-handoff`，不保存歷史。重新整理會從起點開始。每次最多 200 步，達上限後要求匯出／重設。

## 六個已實作情境

| 模組／情境 | 觀察重點 | 自由操作 |
| --- | --- | --- |
| Kafka · `isr-gate` | ISR 3→2→1；leader 存活但不滿足 minISR；副本重啟後還要追上 | Produce、停止／啟動／追上 B 或 C |
| Kafka · `offset-replay` | 業務已處理但 offset 未提交；重啟後同一筆產生第二次外部效果 | Poll、process、commit offset、consumer crash／restart |
| Redis · `stale-invalidation` | Miss→回源→hit；DB 更新後 cache 仍舊；失效後回填 | Read、更新 DB、刪除 cache |
| Redis · `ttl-boundary` | t=4 命中不續期；t=5 讀取必須 miss，再回填新 TTL | 推進邏輯秒、讀取、更新、失效 |
| MySQL · `commit-handoff` | T1 私有值 90、T2 等鎖；T1 提交後 T2 從 90 減 20，最後 70 | 兩連線各自 begin／update／read／commit／rollback |
| MySQL · `rollback-handoff` | T1 回滾後已提交值維持 100；T2 接手減 20，最後 80 | 同上，可改變交易交錯順序 |

情境與按鈕使用相同 transition，動畫和數字都從模型狀態取得。已知但當下無法執行的操作會留下原因；未知操作明確拋錯。

## 展示與操作

原創 SVG／CSS 2.5D 機櫃、連線、狀態燈與元件細節，提供平面模式。可用 Tab、Enter、空白鍵選取元件與時間點；狀態除了顏色也有文字。依系統 `prefers-reduced-motion` 關閉流動動畫。

手機採上下排列，拓撲保留可讀尺寸，可在圖內左右捲動。整頁不需水平捲動。播放速度只決定觀看節奏，不推進 Redis 邏輯時間。

沒有外部字型、CDN、追蹤、登入、API key 或真中間件連線。執行只處理合成資料；伺服器僅提供 build 產物。模型來源與省略內容直接呈現在頁面。

## 模型邊界

| 模型 | 固定前提 | 首版省略 |
| --- | --- | --- |
| Kafka | 單 partition、3 replicas、固定 leader A，`acks=all`、`min.insync.replicas=2`，ELR／unclean election 關閉；手動提交 offset | 選主、KRaft、rebalance、網路延遲、追加後失敗、交易與 exactly-once |
| Redis | 單 key、cache-aside、TTL=5 邏輯秒、獨立 DB 版本 | 真記憶體回收排程、eviction、持久化、replication、cluster、並發回填競態 |
| MySQL | InnoDB／READ COMMITTED、明確交易、既存主鍵列等值更新、非索引數值欄位 | SQL parser、gap／next-key lock、deadlock、timeout、undo／redo、crash recovery |

`minISR=2` 不代表「ISR 有三台時，兩台 ACK 就成功」；成功 Produce 複製到所有當前 ISR。Redis 一般 GET 不延長 TTL。MySQL 等待者保存 UPDATE 操作，取得鎖後再計算。

測試證明模型及介面符合本實驗契約，不代表真產品整合或性能驗證。官方依據見 [SOURCES](SOURCES.md) 和各 adapter 的 `sources`。

## 驗證與建置

```sh
npm test
npm run check
npm run build
```

`test` 跑 Node 原生測試；`check` 檢查語法、契約、每個情境狀態下的公開操作、純函式／事件參照與路由；`build` 複製靜態資源，不需 bundler。

真瀏覽器驗收使用鎖定版本的 Playwright Core：

```sh
npm ci --ignore-scripts
npx playwright-core install chromium
npm run build
npm run test:browser
```

Linux 新環境可能需 `npx playwright-core install --with-deps chromium` 安裝系統依賴。已有可執行 Chromium 時可指定 `CHROMIUM_PATH=/path/to/chromium npm run test:browser`。

測試涵蓋六情境、桌面／手機、鍵盤 inspector、單步、回退、重設、分支、播放／暫停、平面模式、匯出及錯誤路由。阻擋並記錄非本機網路請求；`artifacts/` 產生畫面和 `browser-report.json`。產物不進 Git，CI 保留 7 天。

根 CI：[`middleware-observatory-ci.yml`](../../.github/workflows/middleware-observatory-ci.yml)，只在本 lab／其 workflow 變更時觸發，只讀權限，沒有 deploy／publish。

## 如何新增中間件

先依[擴充路線](ROADMAP.md)選一個有明確因果的問題，再讀[模型契約](docs/model-contract.md)。每個 adapter 獨立提供：

- `initialState()` 與純函式 `transition(state, actionId)`。
- `view(state)`：拓撲、狀態、指標、元件責任。
- `actions` 與至少兩個 `scenarios`，涵蓋成功與失敗／等待／恢復。
- 官方來源、固定前提、省略內容和語義測試。

新增 `src/adapters/<name>.js`、`tests/<name>.test.js`，在 `src/registry.js` 登記後，共用介面就能產生入口、情境與按鈕。不需在 renderer／engine 加中間件判斷。

`src/adapters/` 管模型；`src/engine.js` 管紀錄／回放；`src/app.js` 管 DOM／SVG；`styles.css` 管呈現；`tests/` 管語義與瀏覽器驗收；`scripts/` 管建置／服務／契約檢查。

## 來源與接手

借鑑 [Kubernetes3D](https://kubernetes3d.com/) 的情境、拓撲、可點選元件、故障干預與事件說明，自行實作跨中間件模型及介面。上游不是 runtime dependency；固定版本、授權與使用範圍見 [SOURCES](SOURCES.md)。

- [SDD](SDD.md)：需求與設計。
- [SUCCESS](SUCCESS.md)：驗收與缺口。
- [verification](docs/verification.md)：實測與獨立審查。
- [ROADMAP](ROADMAP.md)：其他中間件與深化方向。
- [BOARD](docs/tasks/BOARD.md)、[issue #1362](https://github.com/fallrising/newclear/issues/1362)：任務與交付。
