# 〈溪林失蹤者〉離線盲測包（AC-10）

目標是讓試玩者不用安裝 Godot、不必從 Git checkout 啟動。提供 Linux x86_64（已實跑）及 macOS Universal（交叉匯出，原生待驗）。各 ZIP 含無劇透指引、[回饋表](FEEDBACK.md)、本專案與引擎授權聲明。未公開部署、未執行真人盲測、不新增玩法。

## 重建

建置端需 Python 3.11+，及 [官方 Godot 4.5.1 stable release](https://github.com/godotengine/godot-builds/releases/tag/4.5.1-stable) 的 `Godot_v4.5.1-stable_linux.x86_64.zip`（解出編輯器）與 `Godot_v4.5.1-stable_export_templates.tpz`。核對官方下載的 SHA-256：

| 檔案 | SHA-256 |
|---|---|
| Linux 編輯器下載 | `02ec53d1cc7dbb9cc6355393c61b9ab43d1244751a124f10248a4802830788cd` |
| 匯出模板下載 | `1998af37f1387684e2c211cdb483daf492fc64dc6b12096bddcdca25b6910c86` |

從 `labs/gamecraft-study/` 執行（指定實際路徑；不覆寫已有 ZIP）：

```sh
python3 playtest/build.py --godot /path/to/Godot_v4.5.1-stable_linux.x86_64 \
  --templates /path/to/Godot_v4.5.1-stable_export_templates.tpz \
  --output /tmp/MissingScout-Linux-x86_64.zip
```

打包器核對工具版本與模板雜湊，乾淨匯入並匯出、自動啟動匯出的**可執行檔**確認章節初始化、列印該 ZIP 的 SHA-256；不需網路。Godot 的 `content/*.json` 不是預設資源，需由匯出 preset 額外包含。`notices/` 取自 `godotengine/godot@f62fdbde15035c5576dad93e586201f4d41ef0cb` 的 `LICENSE.txt` 與 `COPYRIGHT.txt`，以原文收錄。

## macOS Universal（AC-11）

加上 `--platform macos` 並指定新的輸出檔 `MissingScout-macOS-Universal.zip`，使用同一官方模板 TPZ。匯出用 Godot 自帶 ad hoc 簽署，不使用 Apple 憑證、沒有公證。ZIP 包含 `石渡鎮：溪林失蹤者.app`、[Mac 無劇透指引](START-HERE-macOS.md)等。

- **驗證範圍**：Linux x86_64、Python 3.12.3／Godot `4.5.1.stable.official.f62fdbde1`。ZIP 測試通過，檢查 Info.plist、Unix 可執行權限、arm64／x86_64 Mach-O slices 與各自 `LC_CODE_SIGNATURE` 資料，並比對 `CodeResources` 封印所列 SHA-256（含與執行檔同名的章節 PCK）。另以官方 Linux runtime 載入 Mac 匯出的同一個 PCK，確認正式章節 ready；暫存副本的破壞 Mach-O 標頭與替換 PCK 均被拒絕。**這不等於執行 Mac 程式，也不是簽章信任或 Gatekeeper 驗證。** Mac 視窗、鍵盤、聲音和啟動仍待在 Mac 上確認。
- **來源與測品**：基準 `fallrising/newclear@58ef13f465682ac47dad1a3b1e3a2e96252afd53`，Godot macOS export 行為來自 `godotengine/godot@f62fdbde15035c5576dad93e586201f4d41ef0cb` 的 `platform/macos/export/export_plugin.cpp` 與官方模板。測品 ZIP SHA-256 `701e5fcc72a0e6b61e3adba7df7deac6d354f19473c4044ed70112c90a80015f`，63,122,090 bytes。改動後同一腳本預設 Linux 匯出與 ZIP、headless 章節啟動仍通過。本輪未改章節規則。
- **獨立程式審查**：Claude Code／實際 `claude-sonnet-5-5`、medium，工具與 MCP 禁用。初審要求將 Mac 指引納入審查、檢查兩個 Mach-O 切片的簽署資料及 PCK 資源封印；補齊後複審 `ACCEPT`。在最終 ZIP 另核對中文 `.app` 名與 UTF-8 標記，沒有宣稱 Mac Finder 或 Gatekeeper 已驗。

## Linux 驗證及限制（AC-10）

- 基準 `fallrising/newclear@f9f85be807320c2dfb448d4ebd8258257d12a258`；驗證 Python 3.12.3、Godot `4.5.1.stable.official.f62fdbde1`。初版只匯出所選場景時，Godot 退出碼為 0 但轉譯缺少巢狀資源；改為匯出專案資源、排除來源外的測試與 Web 目錄，並強制檢查正式章節 ready 訊號與錯誤字樣，防止空白視窗被宣稱成功。短時間 headless 退出時引擎有 `ObjectDB instances leaked at exit` 警告，非啟動失敗。
- **真的拿 ZIP 來玩**：受驗 ZIP SHA-256 `84999bf414067dc635e1635ad072d1eeda6a6b3e1ec8af90c0580f2c2f122aae`，26,693,452 bytes。解到有空格的乾淨路徑，從另一 cwd、空白 HOME、隔離網路命名空間執行，未帶 `--path`、沒有外部 PCK。Linux X11/Xvfb 960×540／Mesa llvmpipe、Dummy 音訊，以實際鍵盤事件完成委託、戰敗／重試、護送和追敵兩結局；這不是人類測試。極簡 host 缺 Xcursor，補上系統桌面函式庫才成功；ZIP 不代裝 OS 套件。未驗 Wayland 原生、別的 Linux 發行版、實體 GPU 或聽感。
- **靜態檢查**：章節無線上請求或遊戲存檔，讀檔僅既有專案格網；引擎可能產生本機日誌。授權聲明皆在 ZIP。Claude Code 2.1.333／實際 `claude-sonnet-5-5`、medium、禁用工具與 MCP，審查腳本、設定及試玩文字 `ACCEPT`，未代跑。

## 真人試玩的停線

只分享 ZIP、雜湊和無劇透指引，不要先給劇情截圖或提示。先收五位新玩家的回報：是否能啟動、自行通關、理解取捨、想不想再玩。回饋表由玩家主動交付；不把個人資料或完整本機日誌放入 repo。先看第一個共同卡點，再決定要修操作、戰鬥還是抉擇，**不先擴地圖**。
