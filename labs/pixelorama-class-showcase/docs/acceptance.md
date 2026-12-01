# 驗收紀錄

## 2026-12-01：清晰度 A/B

- 候選基準：`fallrising/newclear@01a33ac4c53df874921d8f852c58dfd9729d1702`。沿用魔法師原始 `.pxo`／圖集，只改本機預覽與驗證；不加新美術、不公開部署。路由與來源固定於[任務板](tasks/BOARD.md)。
- 從 lab 目錄：`python3 preview/build.py --output /tmp/mage-preview.html`，再用 `python3 preview/check_browser.py /tmp/mage-preview.html`（Playwright 1.65.2／Chromium 159.0.8154.6）。原始版、B 的 DPR 1.25 整數像素倍率、縮窄到 280px 後重排、B 切回 A 保留減少動態的關鍵影格、播放回待機及零連外均通過；重跑 GUI 改色匯出的瀏覽器讀回亦通過。
- 主控看過同一 Chromium、320px/DPR 1.25 的原版與清晰版截圖，確認背景與輪廓在該環境更易分辨；不是實機 Safari 或 owner 視覺驗收。未變更美術方向，未派外部美術角色。
- Claude Code 2.1.317／`claude-sonnet-5-5`（實際 `modelUsage`、medium、單輪、無工具／MCP、外部 timeout 100s）獨立唯讀審查預覽程式與 CLI JSON，結論 ACCEPT、無阻擋；未代跑瀏覽器或讀二進位原稿。目標裝置判讀仍待 owner 比較。

## 2026-12-01：魔法師本機切片

- 基準：`fallrising/newclear@f2e2772bfb635cdb92730e0cb5a6cc8a81c88045`，工作範圍 `labs/pixelorama-class-showcase/` 及生成的 `PROJECTS.md`。[共用交付契約](https://github.com/fallrising/desk/blob/09aa008a66383c0326f08f9b1cc699e4b07afcf7/docs/delivery-and-handoff.md)。
- 素材為本輪原創程式繪製 seed（MIT），由 Pixelorama GUI 匯入、加上 idle/skill 標籤並原生儲存；一個像素圖層，10 格。原稿 SHA-256 `c0a134ed3b11e5123ac172f25eebc369b76eac8c8a6eb9ce39d27e31f7fb445b`。
- 工具：[官方 Pixelorama v1.2.4 Linux x86-64](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.4)。下載包 SHA-256 `692473e44fe90ea02de49048343d6b3cb86749b7beb166286dbc3a308c568e0b`，binary `2cb27aee3f7fdf763d0ae16972f6975606959a071f4cd33f6ef1429eb8385049`。GUI 在 Xvfb／GL 跑；CLI 開檔匯出 exit 0，有 Godot shader／重複 signal 診斷，未掩蓋，不視為其他平台已驗證。
- 從 lab 根目錄匯出：先建立獨立暫存輸出目錄，設定 `PIXELORAMA_BIN` 指向上述 binary，執行 `"$PIXELORAMA_BIN" --headless --quit -- --export --spritesheet --json --direction 0 --output "$EXPORT_DIR/mage.png" "$PWD/assets/source/mage.pxo"`。JSON 只將輸出目錄欄位的本機絕對路徑替換為 `assets/raw-export`；CLI JSON 遺漏 tag，adapter 驗證 `.pxo` 原生 tag，不補寫假匯出欄位。
- 連續兩次匯出：Pillow 13.0.0 比對解碼 RGBA 完全相同；兩份 PNG SHA-256 皆為 `ae07af2759757e91dc0e072c741c698762f33aee33ab44ed8b6ebdf17cbffedc`。在 GUI 把第 1 格法杖像素 `(29,17)` 改成 `#ffb45e` 後另存／重匯出，只有該像素改變。改動版本只作對照，不取代原稿。
- Python 3.12.3：`python3 preview/build.py --output /tmp/mage-preview.html`。Playwright 1.65.2／Chromium 159.0.8154.6 實跑：390×844、透明角落、待機、火球畫素、播完回待機、減少動態之火球關鍵影格、HTML 回讀改後色值，無未捕捉錯誤或 HTTP 請求。修改版使用 `--source`／`--raw` 指向對照檔。未跑 Firefox／WebKit、其他職業、完整產品 AC、owner 視覺驗收或獨立審查；不部署。

## 2026-10-31：SDD 基線

- 需求：issue #834；範圍為 owner 允許先寫 SDD 的文件里程碑。
- 基準：newclear `427f557b94ce56a97a0daa9427d894dae64fc8fe`。
- 已讀：根 AGENTS.md、docs/project-success.md、現行 inventory 與 PROJECTS；共用契約來源及認領詳見 issue。
- 官方文件：Pixelorama repository、CLI 與 Save and Export，查核日 2026-10-31。

| 檢查 | 結果 | 邊界 |
| --- | --- | --- |
| 規格交叉核對 | 已定義四職業、6 指標、等級公式、素材與 AC-01–07 | 設計結果，不是產品測試 |
| 能力 oracle 算術與尺度 | passed：80 組職業／等級向量未超尺度、4 組 oracle 及動畫時長算術吻合 | 不代表尚不存在的 stats.ts 已通過 |
| 元件 SUCCESS／導航與索引 | 局部 AC 對照、必要 heading、lab 內連結與 whitespace 通過；完整官方檢查待 CI | 不冒充完整 runtime 驗收 |
| Pixelorama 安裝、GUI 開檔、CLI 匯出 | 未執行 | 此輪只建立 SDD；沒有原生素材 |
| 瀏覽器 Demo、build、E2E、視覺審查 | 未執行 | 前端尚未實作 |
| 獨立 review、合併、發布／部署 | 未完成／未執行 | 本輪 Draft-only，無 usable tag |

終端 clone 嘗試在 newclear 與 knowledge-base 均收到 `Could not resolve host: github.com`。GitHub App 讀取與 issue 寫入可用，文件透過 App 的 Git tree／commit 工作分支發布；不據此判定私人 repo 無法存取。完整 checkout 不可得的檢查與可執行的局部檢查必須分別記錄；完整 repo 檢查以 GitHub CI 回報為準。

目前所有產品 AC 維持 pending。下一個可驗收成果是魔法師真素材閉環，之後才補四職業與頁面細節。
