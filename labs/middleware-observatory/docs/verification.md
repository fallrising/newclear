# 驗證紀錄

本地檢查、真瀏覽器、獨立審查與 GitHub CI 分開記錄。沒有真 Kafka／Redis／MySQL daemon 整合、部署或 release。

## 本地檢查

Node.js `v24.24.0`、npm `11.21.3`、Playwright Core `1.62.1`。工作目錄為 `labs/middleware-observatory`，根檢查另註。

| 命令 | 範圍 | 結果 |
| --- | --- | --- |
| `npm test` | 模型語義、引擎、loopback 服務 | PASS：64 tests，0 failed／skipped |
| `npm run check` | 語法、契約、操作／情境狀態交叉探測 | PASS：3 adapters、442 組探測 |
| `npm run build` | 自包含靜態產物 | PASS：11 個頂層資源入口 |
| `CHROMIUM_PATH=<實際 Chromium 路徑> npm run test:browser` | 真 Chromium 操作 | PASS：6 情境、3 尺寸、0 瀏覽器錯誤／外部請求 |
| `python3 scripts/check_indexes.py`（repo 根） | 完整 checkout 索引／契約／導航 | PASS：67 contracts、9 llms.txt，完整 checkout |
| `git diff --cached --check`（repo 根） | 預定提交 whitespace | PASS |
| `python3 .github/scripts/check_workflows.py --cache-dir <外部目錄>`（repo 根） | 根 workflows 的 pinned actionlint | PASS：actionlint 1.7.12，52 workflows |

## 瀏覽器範圍

桌面 1440×1040、手機 390×844、小螢幕 320×740。六情境從 initial state 逐步操作，對照每步模型結果。單元測試另有固定期望值（例如 MySQL 70／80）；瀏覽器對照不取代語義測試。

涵蓋回退／重設／分支、播放／暫停、平面模式、鍵盤 inspector／時間線／skip link、JSON 匯出、錯誤路由、reduced-motion、整頁 overflow、console／HTTP 錯誤及外部請求。實際 Chromium 版本為 `158.0.8127.0`；結果寫入 `artifacts/browser-report.json`。已目視檢查桌面與手機畫面。

本地瀏覽器準備曾失敗：系統 Chromium wrapper 缺少 binary，Playwright CDN 回傳 HTTP 403。改在 checkout 外安裝 npm `@sparticuz/chromium@158.0.1`、解壓其 binary 並明確透過 `CHROMIUM_PATH` 執行；未將此替代依賴加入專案，也未繞過 TLS。這是 Chromium 158 的實測，不宣稱是 Playwright 預設 Chromium 151 的結果；後者由 CI 驗證。首次 browser run 亦抓到路由事件尚未完成就斷言的測試時序，已改為等待錯誤提示消失後再驗證。

## 獨立審查

實作 worker 使用獨立 branch／worktree，lead 整合後交叉審查。第一輪發現並修正 skip link 與 hash router 衝突、時間線重繪丟失鍵盤焦點，以及 reduced-motion 測試吞掉缺少 selector 的錯誤。另修正 Kafka 停止副本時不應把複製線標示為流動，以及契約範例缺少 edge 目標節點。Redis／MySQL 26 項與 Kafka 33 項測試分別由另一 worker 獨立重跑通過；未見阻擋語義問題。最終獨立覆核 candidate `228a77bf72dacf40bb8c162b7b7319266a46ca12` 通過；另一 worktree 在 2026-12-28T17:52:36Z 前完成 `npm ci --ignore-scripts`、64 tests、442 probes、build、六情境／三尺寸真 Chromium、完整根索引與 actionlint 重跑，無阻擋問題且 tracked tree 乾淨。

## 審查版本

- Kafka 交叉審查確認上述 candidate 的 adapter／tests 與已核對 SHA-256 完全一致，33 項語義測試證據適用。
- Redis／MySQL 交叉審查確認四個模型／測試檔未變，26 項測試及額外 own-write／other-read／TTL 邊界探測通過；契約範例缺失節點已修正。
- 共用 UI／engine／scripts／workflow 由獨立 worktree 對上述 candidate 完整驗收；後續交付記錄更新不改產品程式。

## CI 與交付

CI 使用 Node `24.18.0` 與鎖定 Playwright 對應的 Chromium；本地 Node patch 不同，各自記錄。已確認以下四項在遠端提交 `c321972cd06664590ebfb32730df82101931fad0` 全部成功；此提交的產品程式與獨立審查 candidate 一致。後續只有驗收文件更新，最新狀態仍以 [PR #1364 checks](https://github.com/fallrising/newclear/pull/1364/checks) 為準。

| CI | 已確認結果與連結 |
| --- | --- |
| Middleware observatory | [success，含 Chromium 安裝及 browser journey](https://github.com/fallrising/newclear/actions/runs/52352504455) |
| Project success contracts | [success](https://github.com/fallrising/newclear/actions/runs/52352504304) |
| llms.txt CI | [success](https://github.com/fallrising/newclear/actions/runs/52352504375) |
| Workflow static validation | [success](https://github.com/fallrising/newclear/actions/runs/52352504242) |

交付停於 Draft PR，`mainline: incomplete`、`usable_tag: none`、任務板 `in_progress`；後續合併與可用標記遵循 owner 授權和 repository 規範。

## 交付通道與內容回讀

終端 `git push -u origin agent/middleware-observatory` 因缺少 GitHub 登入憑證而失敗（could not read Username），沒有把此錯誤當成 App 無權存取。改用 GitHub App 的 create_tree／create_commit 形成原子提交，保留最新 main 基準 `6a4934d261570ccf52f9047fc4be1837946752d5`；建立專用分支並以 expected SHA／非 force 更新。

公開實作 commit：`08716fc68fa342ca6cab1fb34300a93022c5007f`。其 root tree `2fd0e4dd2ee2cab05388df04579111756e341824` 與已驗證本地交付 `30a514c065503d8afc9198407f28c15718f8b608` 完全相同；該本地交付在審查 candidate 之後只更新驗收／交付文件。因 App 重新建立 commit，SHA 不同但內容一致。後續提交只修正公開 SHA 映射及交付記錄；本地 reviewer 的 SHA 明確保留為本地證據，並非宣稱遠端存在相同 commit。

遠端 README、package.json 與根 workflow 已透過 GitHub App 逐檔回讀，blob SHA 與本地一致；PR 的 head、base、draft 狀態亦已確認。CI 完整上傳 browser evidence artifact，保留 7 天。
