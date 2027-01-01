# 執行、建置與保存

本 lab 使用原生 HTML、CSS、JavaScript 與 Node.js 24，沒有第三方執行依賴，不需要 `npm install`。
所有命令的工作目錄都是 `labs/learning-dashboard-design`。設計入口見 [README](../README.md)，驗收邊界見 [SUCCESS](../SUCCESS.md)。

## 啟動三款 demo

```sh
npm run dev -- --port 3000
```

開啟 `http://127.0.0.1:3000/#today`；`#sprint` 是目標航線，`#garden` 是累積花園。
預設只監聽 loopback。`PORT`／`HOST` 環境變數可提供預設值，CLI 參數優先。若受控預覽環境要求其他介面，可明確使用 `--host 0.0.0.0`；這會讓同網路介面可達，並不新增認證。
接受受控預覽附帶的 `--strictPort`；Node 本來就會在指定埠被占用時失敗，不會偷偷換埠。
`/__qa/responsive` 是開發專用的 320／390／768／1024／1440 px iframe 檢視入口，不包含在建置輸出。
先跑 `npm run export` 後，`/__qa/export` 可透過同一個開發伺服器預覽單檔 HTML；未匯出時回傳 404。這個開發專用路徑使用禁止連線的 CSP，供瀏覽器核對內嵌版本，不加入 Worker 或靜態站台。

資料固定於示範日 **2026-12-30**，不隨電腦日期變動。互動只存在目前頁面的記憶體：課程篩選、勾選、計時器與種下的目標不會寫入檔案、localStorage 或帳號。

## 建置與檢查

```sh
npm run build
npm run check
npm run export
```

| 輸出 | 用途 | 存續與執行方式 |
| --- | --- | --- |
| `dist/client/` | 靜態 HTTP 版本 | 用 HTTP 伺服器將此目錄當網站根目錄；所有資產與 `api/site-info` 都在其中。預設沒有到期時間。 |
| `dist/server/index.js` | Cloudflare Worker ESM | 預設匯出 `fetch` handler，亦匯出可測試時鐘的 `handleRequest`；本 lab 沒有部署腳本或帳號設定。 |
| `dist/learning-dashboard-demos.html` | 單檔離線保存版 | 將 CSS、原創字型、favicon 及七個 ES modules 內嵌，直接由支援 JavaScript modules 的現代瀏覽器開啟。沒有外部資產請求。 |

`dist/client` 使用網站根路徑，不能直接用 `file://` 開啟，也未宣稱支援任意子路徑部署；需要單檔時使用 `npm run export`。
可以用 `npm run export -- --out dist/my-dashboard.html` 指定另一個輸出檔案。
輸出皆為生成物，修改來源後重新生成，不提交 `dist/`。

## 可選的一週展示期限

預設 [site-config.json](../site-config.json) 的 `publishedAt` 與 `expiresAt` 都是 `null`，因此這份 repo 不會因原展示網站過期而失效。

需要研究期限行為時，先查看 [one-week.example.json](../config/one-week.example.json)：範例固定於 UTC `2027-01-01T00:00:00.000Z` 至 `2027-01-08T00:00:00.000Z`。這只是測試範例，不是已部署的新網站，也不表示範例在未來仍有效。實際展示設定需提供自己的固定起訖時間，兩者相差恰好七天。

```sh
npm run build -- --config config/one-week.example.json
```

此命令只產生 Worker，並移除生成目錄中的 `dist/client`。原因是普通靜態檔案無法在伺服器端拒絕過期存取；TTL 版本必須由 Worker handler 提供。
Worker 每個請求先查到期時間，到期當下及之後，頁面、程式、字型、API、未知路徑均回傳 `410 Gone`，並使用 `no-store`。
已開啟的頁面每 15 秒與回到前景時查目前時間；這項瀏覽器提示不替代 Worker 的請求檢查。

`publishedAt` 是期限計算的固定起點，並非「在此之前禁止存取」的排程開關。重新建置不改日期，也不延長期限。
`npm run dev -- --config config/one-week.example.json` 使用相同期限設定。無效 JSON、缺漏欄位、無效時區、非標準 UTC 時戳或不是七天的期限會失敗，不會靜默變成永久公開。

恢復永久 lab 輸出，重新跑預設 `npm run build`。即使已研究 TTL，`npm run export` 仍明確產生永久離線保存版；停止服務無法撤回已下載的 HTML、原始碼或瀏覽器保留的副本。

## 程式邊界

| 檔案 | 責任 |
| --- | --- |
| [web/data.js](../web/data.js) | 唯一的合成每日資料與課程分項；總計、sparkline、增幅的來源。 |
| [web/app.js](../web/app.js) | hash 路由、課程／期間狀態、重設、計時器及頁尾。 |
| [web/site-info.js](../web/site-info.js) | 取得展示設定；匯出時替換為明確的離線設定，避免相依伺服器。 |
| [scripts/config.mjs](../scripts/config.mjs) | 設定入口驗證與 CLI 參數。 |
| [scripts/handler.mjs](../scripts/handler.mjs) | 同一份 HTTP／期限實作，由開發伺服器使用，也直接內嵌到 Worker。 |
| [scripts/build.mjs](../scripts/build.mjs) | 打包 web 資產與 Worker，決定是否產生靜態版。 |
| [scripts/export-html.mjs](../scripts/export-html.mjs) | 保留模組作用域，遞迴內嵌模組與資產。 |
| [scripts/check.mjs](../scripts/check.mjs) | 執行資料、渲染、路由、期限、匯出與實際開發 HTTP server 檢查。 |

字型已預建且是原創 5×7 像素數字。只有刻意重建 `web/assets/study-pixels.woff` 時，才需要額外安裝 Python 的 fontTools 並執行 [scripts/font.py](../scripts/font.py)；這不在一般執行或 CI 的相依範圍。

## 本輪 runtime 證據與限制

來源 demo 版本為 `bf26b926ea3f21954d96c024801d9fd1334f8921`。本輪在 Node **v24.24.0** 實跑 `npm run build`、`npm run check`、`npm run export` 均成功：

- 合成資料為 84 天、5,190 分鐘、42 個學習日；近七天 744 分鐘，前七天 666 分鐘，課程分項加總一致。
- 24 組課程／期間／視圖組合的卡片結構與每卡一個主角標記通過。標記檢查不等於人眼看出唯一主角。
- 預設 Worker 的 15 個頁面／資產／API 路徑在遠期時鐘仍可用；GET、HEAD、405、404、損壞 URL 400 通過；生成靜態檔與原資產 byte 相同。
- 實際開發 HTTP server 在 OS 配發的 loopback port 啟動並提供頁面、設定、QA fixture；錯誤路徑、方法及 HEAD 通過。壞的期限設定會在啟動前失敗。
- 實際建置並載入 TTL Worker：到期前 1 ms 仍可讀，到期與之後均為 410；靜態版被移除，重建結果不移動期限。只有請求時鐘被替代，未連 Cloudflare。
- 單檔匯出七個模組通過 JavaScript 語法檢查；實際載入打包後的資料、展示設定與三個 render 模組。它們不再有相對模組路徑或網路 fetch。
- B 的時數增益由 `daily.byCourse.systems` 推導為 **+11%**；當它沒有正增益時使用中性文字。C 的課程詳情對下降、零變化與缺少比較基準使用中性文字；透過實際點擊 handler 與最小 DOM 邊界替身驗證。

共用與 sprint CSS、`web/data.js`、`web/ui.js`、今日視圖與原創字型／favicon 均與來源 byte 相同。`garden.css` 額外修正窄螢幕學伴與文案的避讓：學伴留在圖景區，長名稱接在後方。其餘必要變更是 `app.js`／`index.html` 頁尾與設定載入、新增 `site-info.js`，以及 B／C 的增益語義。
本文件的 Node 檢查沒有測量像素排版、實際滑鼠與鍵盤行為、離線瀏覽器載入或完整無障礙。瀏覽器截圖與互動證據另見 [驗證紀錄](evidence/README.md)，歷史證據需保留其版本與差異說明。
