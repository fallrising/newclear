# 驗證紀錄

本紀錄區分原始展示的歷史證據、本輪可攜移植檢查、瀏覽器觀察及遠端 CI。Node 的 render／屬性檢查不等於排版或完整無障礙驗收。

## 來源與版本

- 原始 demo：`bf26b926ea3f21954d96c024801d9fd1334f8921`，三款展示使用合成資料與原創素材。
- newclear 整合基準：`02053606dc63b080890382ce89e1ce251c2f01b1`。
- 驗收實作 head：`99dc7687afb8044ef201f8abdb12a2d8a587ec51`；實作與結案 merge SHA 見下方交付表及 [任務板](../tasks/BOARD.md)。
- 規範來源及認領見 [T-0001](../tasks/BOARD.md)。

## 歷史桌面截圖

下列 JPG 為先前交付的原始檔案，本輪從保存的交付檔取回並核對內容；沒有重新生成、裁切或修圖。
它們可以核對整體設計，不能代替這次修改處或所有手機尺寸的驗收。

| 視圖 | 檔案 | Bytes | SHA-256 |
| --- | --- | ---: | --- |
| A | [today.jpg](images/today.jpg) | 117582 | `7c4aa87ef8b233aa5a39a7ab78cbf6ee37cb74b0516612eea9f198f8f1979cf3` |
| B | [sprint.jpg](images/sprint.jpg) | 120187 | `2af63ce541deaa295ac5fd21e874929dccec1fc347b610ddeeab909ce36d2e12` |
| C | [garden.jpg](images/garden.jpg) | 116009 | `d50d74b341b4402bb02fa61771a20ed1a31596a3321ce73b42c711c04f1a4ab4` |

原圖的頁尾展示期限屬於歷史部署；此 lab 預設長期可用。B 原圖的 `+12%` 是舊版硬編碼值，移植版改為分散式系統近七天資料派生值；圖說不將該舊數字當成現行結果。

### 歷史視覺與互動的適用邊界

原展示已測試桌面課程／期間篩選、今日待辦、倒數啟停、git 節點、里程碑、花園平面切換、鍵盤選日、命名目標與重設。
原始碼內的舊 `qa/review.md` 曾記錄 A 320px 最後回讀未填入，因此沒有原樣複製成「全部手機通過」證據。
本輪獨立 reviewer 實際檢視上述三張歷史圖：A 的 12.4、B 的 14／63%、C 的體素／86.5 仍清楚；次要 KPI 降級、紅色對應現在、綠色對應正增幅、完成勾選為靛藍、空地與學伴保留。

## 本輪本地檢查

日期：2027-01-01。執行環境：Node.js 24.24.0、npm 11.21.3、Python 3.12.16。

| 檢查 | cwd | 結果 |
| --- | --- | --- |
| `npm run build` | `labs/learning-dashboard-design` | passed；13 個資產，Worker 144,744 bytes |
| `npm run check` | `labs/learning-dashboard-design` | passed；資料／24 組 render／13 卡／HTTP／固定 TTL／真實 dev server／匯出模組 |
| `npm run export` | `labs/learning-dashboard-design` | passed；單檔 HTML 174,554 bytes、7 個內嵌 ES modules |
| `python3 scripts/check_indexes.py` | repo 根 | passed；75 個 SUCCESS 契約、12 個 component llms.txt，0 errors |
| `python3 .github/scripts/check_workflows.py --cache-dir <外部快取>` | repo 根 | passed；actionlint 1.7.12，56 個 root workflow |
| `git diff --cached --check` | repo 根 | passed |

Workflow 使用與 repo 既有規範一致的 Node 24.18.0；上述本地版本如實保留。checkout 與 setup-node 的完整 action SHA 已透過 GitHub API 核對存在。

## 本輪瀏覽器驗收

2027-01-01，在本輪 lab 的本機預覽實際操作。桌面 viewport 寬 1,348 CSS px；手機使用 repo 內 `qa/responsive.html` 的同源 iframe，分別以 320／390 CSS px 執行。這是窄 viewport 驗收，沒有冒稱實體手機或 iOS Safari 測試。

| 範圍 | 操作與可見結果 |
| --- | --- |
| A 篩選與數值 | Rust 近七天 4.2h／+13%；切換近 30 天為 10.3h／-2%。負增幅的 badge 是中性色 `rgb(108, 96, 136)`，沒有使用紅或綠。 |
| A 待辦與計時 | 勾選所有權練習後，待辦分鐘從 25 變為 0，顯示留白文案；啟動 25 分鐘計時後暫停，觀察到 24:50 與「繼續專注」。沒有等待完整 25 分鐘。 |
| B 歷程與里程碑 | 大數字 14 天、章節 63%、專題近七天增益 +11%；點選 12.25 歷程能更換詳情，勾「失敗案例實驗」後 meta 由 1/4 變成 2/4。 |
| C 花園與課程 | 體素／平面可切換；日期格按 ArrowUp 選到 12.29、114 分鐘；展開分散式系統顯示 75%、320 分鐘、+11%。 |
| C 空地與輸入 | 輸入「下一個實驗 <lab>」後以純文字顯示，DOM 沒有新增 `lab` 元素；重設恢復空地與初始選擇。 |
| 窄 viewport | A／B／C 在 320、390 共六組中，`scrollWidth === clientWidth`；各視圖主角區數為 5／4／4。另以截圖檢視層級、留白與文字換行。 |
| 單檔 HTML | 開啟 dev 專用匯出檢視路徑，在 `connect-src 'none'` 下成功載入，頁尾標示離線保存版；A／B／C 切換正常，B +11% 與 C 84 天花園仍可讀。這證明匯出內容在禁用連線的頁面環境可執行，沒有冒稱另測過所有瀏覽器的 `file://` 行為。 |

### 截圖與視覺判讀

下列為本輪直接擷取的 JPEG 原檔，沒有修圖。手機圖取自 320 × 2,700 的 iframe 區域；底部空白屬固定高度的測試容器，不是產品頁面填充。390 px 已量測與操作，沒有另存重複截圖。

| 視圖 | 桌面 | 320 px |
| --- | --- | --- |
| A 今日工作台 | [today-current.jpg](images/today-current.jpg) | [today-320.jpg](images/today-320.jpg) |
| B 目標航線 | [sprint-current.jpg](images/sprint-current.jpg) | [sprint-320.jpg](images/sprint-320.jpg) |
| C 累積花園 | [garden-current.jpg](images/garden-current.jpg) | [garden-320.jpg](images/garden-320.jpg) |

以縮小觀看與截圖逐卡檢視：A 的 12.4／月曆／待辦分鐘、B 的 14／63%／git 歷程、C 的體素／86.5 各自保有主角；輔助 KPI 沒有和主角等大。13 張卡都能辨識共同的卡頭、meta 與淺色面板。這是視覺判讀，與自動檢查 `data-hero` 數量分開記錄。

紅色可見於月曆今天、截止軸現在、git 的當前節點與花園今天；綠色只在正增幅標籤。完成勾選與選中狀態仍為靛藍，-2% 為中性；過去／假期有斜紋與文字。空地保留學伴與可命名的下一步。圖表只有峰值／均值標示及虛線均值，沒有新增網格線。

| 檔案 | Bytes | SHA-256 |
| --- | ---: | --- |
| `today-current.jpg` | 117809 | `27eb2e0a7416c0a0826169102796f9d2e6d95917d5c7abe4d44fda095412f1cb` |
| `today-320.jpg` | 90967 | `77328d03d191567becedf77f7e192088600dab63218cd195565c4fa06500531f` |
| `sprint-current.jpg` | 120221 | `26243daf9edec6d5e6c7a12e072278ed2bc0ef11f7f13efbdfdf52ee56ed7272` |
| `sprint-320.jpg` | 88233 | `61544cdfc922f6c348ce3dc031864439ce87bc91ebae2efabd4e7c09142819c7` |
| `garden-current.jpg` | 116043 | `909b1b54a75d37ccccab3dc3c2406423e5341f4879adbf17a2f505cd8c531e58` |
| `garden-320.jpg` | 75792 | `545b8543e7ce02f83d0969322eca232486f47285b9f75f316dd346f63a691438` |
| `garden-320-long-name.jpg` | 84727 | `4f2458c21ffa41acfbbafe87c1194d2708239b6fc85b7261228e431043bcd743` |

### 審查發現與修正

final review 指出 C320 的學伴原先伸入文案區，長目標名稱可能被遮住。已在 780 px 以下把學伴放回獨立的 120 px 圖景區，文案與名稱接在圖景之後；桌面不變。重新 build／check／export 均通過。

實際回讀 320／390 px：空白文案與學伴外框的垂直間距約 8.21 px；40 字名稱約 11.21 px，兩種狀態皆無水平溢出。另保存 [40 字名稱截圖](images/garden-320-long-name.jpg)。`garden-320.jpg` 已換成修正後原圖；桌面圖仍適用，因該修正只在窄斷點生效。窄版輸入以鍵盤 Enter 開啟／送出／重新留白，40 字文字完整顯示。

## 獨立審查與遠端 CI

1. 初次獨立 reviewer 接受候選 tree `cc41987c2913cfa6d01d92ff9aa13389c974b7be`（基準 `6435143babced555b471eed5ee51b929fa8256de`），唯讀檢視 46 個變更路徑並重跑 build／check／export、索引、空白、相對連結與歷史圖片雜湊。
2. 補入本輪瀏覽器證據後，final review 指出 C320 學伴遮字風險；修正並重驗後，reviewer 最終 **ACCEPT** tree `d5fdb407a44a79183edac1c763ab67012d4b5051`（實作 head `99dc7687afb8044ef201f8abdb12a2d8a587ec51`）。獨立核對保存圖片與差異，沒有冒稱執行整合者的 CUA 操作。
3. BOARD-only 收尾的 tree `286f5bc69bb50f3f1109c2a468af7cc741f66e09` 另經 reviewer **ACCEPT**；其透過 GitHub app 核對前一個 PR 的真實合併時間、SHA 與四個 CI runs。

| PR / head | Workflow | 結果 |
| --- | --- | --- |
| #1382 / `99dc7687afb8044ef201f8abdb12a2d8a587ec51` | [Learning dashboard design lab](https://github.com/fallrising/newclear/actions/runs/53095474791) | completed / success |
| #1382 / 同上 | [Project success contracts](https://github.com/fallrising/newclear/actions/runs/53095474848) | completed / success |
| #1382 / 同上 | [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/53095474799) | completed / success |
| #1382 / 同上 | [Workflow static validation](https://github.com/fallrising/newclear/actions/runs/53095475327) | completed / success |
| #1384 / `402fbe7049c6c84b6d3e1d0b7d06dea417a8e07a` | [Learning dashboard design lab](https://github.com/fallrising/newclear/actions/runs/53095655913) | completed / success |
| #1384 / 同上 | [Project success contracts](https://github.com/fallrising/newclear/actions/runs/53095655850) | completed / success |

## 正常合併與遠端回讀

終端 push 遇到缺少認證後，另以 GitHub app 確認讀寫權限；以最新基準建立 atomic tree/commit，所有分支更新使用 `force: false` 與 `expected_sha`。每次 tree 都與本地 Git index 完全一致，圖片／字型 blob SHA 逐一核對。沒有跳過認領、review 或 CI。

| 交付 | 已確認的合併結果 | 回讀 |
| --- | --- | --- |
| [實作 PR #1382](https://github.com/fallrising/newclear/pull/1382) | `2027-01-01T05:37:51Z`；merge `2c45b2b801c6b8b75688237ada1873ceea12367b` | API merged=true/state=closed；merge tree `d5fdb407a44a79183edac1c763ab67012d4b5051` 與已驗收實作一致；完整 checkout fetch main 再核對 |
| [BOARD-only PR #1384](https://github.com/fallrising/newclear/pull/1384) | `2027-01-01T05:39:47Z`；merge `3172bcaa79e44365b950b324d0f52340e36f03d7` | API merged=true/state=closed；merge tree `286f5bc69bb50f3f1109c2a468af7cc741f66e09` 一致；五列 AC 已 done，end 為實作 PR 的真實合併時間 |

SUCCESS／PROJECTS 的完成狀態在上述兩個 PR 已合併並回讀之後才投影，`source_commit` 指向實際驗收的實作 head，不指向尚未存在的自我提交。這個狀態回填不新增功能、任務或 AC。

## 限制

這是合成資料的本機設計實驗，沒有驗收持久化、真實帳號資料、跨裝置同步或完整螢幕閱讀器流程。
沒有新部署或重新驗證歷史私有站台登入。可選 TTL 的 Worker 測試驗證的是 Web Fetch handler 邊界；下載後的單檔 HTML 無法由期限撤回。
