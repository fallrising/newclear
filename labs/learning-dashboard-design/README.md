# 學習儀表板設計 Lab · 日日學

文檔檔位：未分級；本次為 owner 指定的設計實驗。依 [文檔政策](../../docs/portfolio-doc-tiers.md) 保留可執行入口與必要規格，沒有改變其他項目的投入決策。

**同一組合成學習資料，三種閱讀方式。** 這個 lab 將「暖紙感、每卡一主角、時間空間化」變成可執行的 HTML/CSS/JavaScript、可複用的規格描述方法與知識樹。
主線狀態與驗證範圍見 [SUCCESS.md](SUCCESS.md)；目前交付進度見 [任務板](docs/tasks/BOARD.md)。

## 從哪裡開始

| 你想做的事 | 入口 |
| --- | --- |
| 先看設計的知識結構 | [知識樹](docs/knowledge-tree.md)：問題、閱讀層級、視覺語義、時間隱喻與實作導航 |
| 把自己的需求說清楚 | [規格描述指南](docs/spec-writing-guide.md)：填寫模板、完整提示詞與改寫例子 |
| 核對這次的八項要求 | [設計規格](docs/design-spec.md) 與 [SDD](SDD.md) |
| 打開三個 demo 或保存 HTML | 下方執行方式與 [runtime 說明](docs/runtime.md) |
| 判斷是否真的符合規格 | [驗收方法](docs/acceptance.md) 與 [實際證據](docs/evidence/README.md) |

## 三款 Demo

| 視圖 | 回答的問題 | 主角與時間隱喻 | 可操作內容 |
| --- | --- | --- | --- |
| A · `/#today` 今日工作台 | 今天先做什麼？最近投入如何？ | 專注時數、去軸柱圖、今天的月曆位置 | 課程／期間篩選、查日期、待辦、25 分鐘計時 |
| B · `/#sprint` 目標航線 | 距離交付還有多久？理解從哪裡長出來？ | 14 天倒數、截止軸、章節環圖、git 式歷程 | 查歷程節點、勾里程碑；課程篩選影響章節進度卡 |
| C · `/#garden` 累積花園 | 過去的投入留下了什麼？ | 84 天體素熱力圖、86.5 小時累積 | 體素／平面、鍵盤查日期、展開課程、命名下一個目標 |

B 的截止軸、歷程與里程碑是固定「分散式系統」專案故事，並不隨課程切換成另一個專案。
所有互動僅保留在本次頁面記憶體；重新載入或「重設示範」會清除。沒有帳號、資料庫或真實個人資料。

### 本輪設計預覽

以下是 2027-01-01 於本輪可攜移植版實際擷取的桌面截圖。B 的 `+11%` 由分散式系統近七天資料派生；頁尾清楚標示本機 lab 可重複使用。
320 px 手機版、歷史截圖的來源與差異，以及實際操作結果，見 [證據](docs/evidence/README.md)。

<details>
<summary>A · 今日工作台</summary>

![今日工作台本輪桌面截圖](docs/evidence/images/today-current.jpg)

</details>

<details>
<summary>B · 目標航線</summary>

![目標航線本輪桌面截圖](docs/evidence/images/sprint-current.jpg)

</details>

<details>
<summary>C · 累積花園</summary>

![累積花園本輪桌面截圖](docs/evidence/images/garden-current.jpg)

</details>

## 本機執行

需求：**Node.js 24**；沒有第三方執行依賴，無需 `npm install`。像素數字字型已隨原始碼提供；只有重建字型才需要 Python 與 fontTools。

```bash
cd labs/learning-dashboard-design
npm run build
npm run check
npm run export
npm run dev -- --port 3000
```

瀏覽器開啟 `http://127.0.0.1:3000/#today`，可切換 A／B／C。
`dist/learning-dashboard-demos.html` 是單檔保存版，可下載後用支援 ES modules 的現代瀏覽器打開。
`dist/client/` 是靜態站台產物；`dist/server/index.js` 是 Web Fetch 介面的 Worker 產物。完整命令、可選固定 TTL 及輸出邊界見 [runtime](docs/runtime.md)。

預設 lab 沒有期限。需要短期展示時可選固定的七天起訖；這是另一個明確配置，不會因重建自動延長。
本輪只將可攜原始碼與文件收錄到 repo，沒有變更原展示站台、發布新站或建立 release。

## 資料與設計契約

示範日期固定為 **2026-12-30**，目標為 **2027-01-13**；不把執行機器的今天混入合成資料。
84 天總計 5,190 分鐘（86.5 小時）、42 個學習日、連續 9 天；近七天 744 分鐘（12.4 小時），前七天 666 分鐘（11.1 小時），四捨五入增幅 12%。
三課程近七天為 320／250／174 分鐘。sparklines 與增幅由同一份 [`web/data.js`](web/data.js) 派生。

每張卡使用相同語法：托盤 → 圖示／標題／副標／meta → 淺色面板。每卡指定一個主角，輔助數據退到 KPI 或標籤；桌面不等寬分割，窄螢幕保留閱讀順序。
靛藍表示圖表與選中；分類用低飽和粉彩；紅只表示今天／現在或逾期，綠只表示正增益；已過／假期另用斜紋和文字，語義不只靠顏色。

## 目錄與修改入口

| 路徑 | 內容 |
| --- | --- |
| [`web/data.js`](web/data.js) | 唯一合成資料來源 |
| [`web/ui.js`](web/ui.js)、[`web/styles.css`](web/styles.css) | 卡片語法、原創像素學伴、視覺 tokens 與響應式規則 |
| [`web/views/`](web/views/) | 三款視圖與互動 |
| [`scripts/`](scripts/) | 本機預覽、建置、驗證、單檔匯出與可選字型生成 |
| [`docs/`](docs/README.md) | 規格、知識樹、描述指南、驗收與實際證據 |
| [`SUCCESS.md`](SUCCESS.md)、[`docs/tasks/BOARD.md`](docs/tasks/BOARD.md) | AC、主線狀態、進度及交付回讀 |

授權沿用 repo 根 [MIT](../../LICENSE)。程式、像素學伴與數字字型均為本次原創；沒有第三方音樂、遠端字型或圖片 CDN。
