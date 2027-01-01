# 學習進度儀表板設計實驗

## 目標與需求來源

將 owner 提供的八項設計要求，落成三款可操作、共用合成資料的 demo，並保存「如何描述這類設計」的知識。後續拿到另一種儀表板需求時，應能沿用問題拆解、卡片契約、語義規則與驗收流程。

需求入口為 [Issue #1376](https://github.com/fallrising/newclear/issues/1376)，完成判定以 [SUCCESS](SUCCESS.md) 的 AC-01～05 為準。本文描述範圍與設計；實際驗證結果放在 [證據](docs/evidence/README.md)，不把設計意圖當作通過紀錄。

## 三個使用問題

| Demo | 使用者要回答的問題 | 頁面第一視覺重點 | 主要動作 |
| --- | --- | --- | --- |
| A 今日工作台 | 今天在哪裡？最近投入多少？下一步做什麼？ | 近 7 天的 12.4 小時 | 選期間、查日期／柱體、勾待辦、開始專注 |
| B 目標航線 | 距離交付還有多久？理解如何走到這裡？ | 距目標的 14 天 | 查學習節點、勾里程碑 |
| C 累積花園 | 時間累積成什麼形狀？哪些日子有投入？ | 84 天體素地形 | 查日期、切平面、展開課程、命名新目標 |

「頁面第一視覺重點」與「每卡唯一主角」是兩層決策。C 頁面先看體素圖，旁邊累積卡仍以 86.5 小時為該卡主角。完整卡片清單見 [設計規格](docs/design-spec.md)。

## 交付範圍

- 原生 HTML、CSS、JavaScript 三視圖，使用 hash 路由 `#today`、`#sprint`、`#garden`。
- 同一份固定合成資料、原創像素學伴與預建數字字型；不依賴外部資產或私人帳號。
- Node 24 本機入口、可重建 Worker 與單檔 HTML 匯出；本機保存版預設不沿用歷史展示期限。
- 八項設計契約、可填寫規格模板、已填提示詞、知識樹及可追溯驗收。
- 任務板、repo 索引、必要 CI、獨立審查、正常 PR 合併與遠端回讀。

這一輪不新增正式學習資料服務、跨裝置同步、帳號權限、資料持久化、真實逾期計算引擎或新部署。既有網站的權限與期限不由本 lab 修改。可選的服務期限用來示範固定 TTL 邊界，無法撤回已下載的 HTML。

## 架構與依賴

```mermaid
flowchart TD
  D["data.js：固定合成資料"] --> A["app.js：路由與共用狀態"]
  U["ui.js：卡片與小元件"] --> V["三個 view：render 與 bind"]
  A --> V
  V --> W["web：瀏覽器介面"]
  W --> B["build：Worker 產物"]
  W --> E["export：單檔 HTML"]
```

[data.js](web/data.js) 保存每日分鐘與課程分項；[app.js](web/app.js) 管理視圖、課程、A 的期間及重設；[ui.js](web/ui.js) 提供卡片、圖示、sparkline、文字 escaping 與學伴。三個 view 分別負責自己的 render 與事件綁定。樣式以 [共用 CSS](web/styles.css) 加上 B／C 視圖樣式組合。

進度卡與每日投入是不同量綱：章節完成度來自課程的 `completed / total`；時數、平均、峰值與 sparkline 來自 `daily`。B 的專題期限、歷程與里程碑是固定教學故事，不是從學習分鐘反推的因果關係。

## 狀態與資料邊界

互動只保留於本次頁面生命週期；重新載入或「重設示範」回到固定初始值。勾待辦與里程碑、專注倒數、命名目標不回寫歷史分鐘，也不假造已完成的新學習紀錄。

空資料的呈現必須區分已過留白、未來尚未開始、沒有待辦，以及讀取錯誤。此版使用隨程式提供的固定資料，不存在真實學習 API 的 loading／error 流程；這些狀態的擴充契約見 [設計規格](docs/design-spec.md)，不可把它們描述成已實作。

## 驗收追蹤

| SUCCESS AC | 本輪可觀察結果 | 驗證入口 |
| --- | --- | --- |
| AC-01 | 三款 demo 可從 README 啟動，匯出後保留核心互動 | [README](README.md)、`npm run build`、`npm run export`、瀏覽器操作 |
| AC-02 | 八項要求有固定編號、資料與互動契約、填寫模板及完整示例 | [design-spec](docs/design-spec.md)、[spec-writing-guide](docs/spec-writing-guide.md) |
| AC-03 | 知識樹可從使用問題連到程式與驗收，不只有術語清單 | [knowledge-tree](docs/knowledge-tree.md) |
| AC-04 | 資料、卡片、HTTP／期限與匯出通過相應檢查；視覺結果有版本邊界 | [acceptance](docs/acceptance.md)、[evidence](docs/evidence/README.md) |
| AC-05 | 索引、獨立審查與 CI 達門檻，合併及回讀留下紀錄 | [任務板](docs/tasks/BOARD.md)、[SUCCESS](SUCCESS.md) |

## 修改順序

先寫使用問題與資料口徑，再列卡片與各自主角，選擇時間隱喻，最後安排版面與材質。修改任何一項資料或狀態，回查卡片、圖例、文字、測試與文件是否仍表達同一件事。只變更配色而不核對語義，或只確認 DOM 標記而不看畫面，都不足以完成此實驗。
