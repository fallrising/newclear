# L2 / L3 Visual Worker runbook

2027-01-02。官方 Desktop Computer Use 僅 macOS/Windows；Linux preview / CLI 不提供相同的原生桌面能力。以下為自建工具實驗，不冒稱官方功能。

| Level | 工具 | 目標 |
| --- | --- | --- |
| L1 | Codex CLI、Shell | 原 Remote SSH/Relay |
| L2 | Playwright MCP、Chromium | DOM/Accessibility、點擊、截圖、Web 測試 |
| L3 | fixture-only Computer Use MCP、Xvfb | 像素、滑鼠輸入、鍵盤、截圖 |

## 準備

只在專用非 root、可拋棄 Linux VM 或 GitHub-hosted runner，無 SSH agent、Docker socket、私人資料與已登入 browser。Node 24、Python 3.12、可用 Chrome/Chromium、xvfb、xauth、xdotool、ImageMagick（import）、python3-tk。系統套件需由操作者審查安裝，勿向正式 VPS 自動執行 sudo。Ubuntu runner 使用 apt 安裝 GUI 測試依賴；npm 依 package-lock.json 安裝固定 Playwright MCP 0.0.87，不用 latest。

```sh
npm ci --ignore-scripts --no-audit --no-fund
python3 -m unittest -v
python3 visual/browser_smoke.py
python3 visual/gui_smoke.py
```

若預設 chromium 不可用，設 LAB_CHROME 為可信 Chrome binary；不關閉 sandbox、TLS，不連私人站。L2 只發送合成 loopback 頁面、使用 fresh HOME／isolated profile、關閉 browser；L3 wrapper 用 xvfb-run、私有 Xauthority、-nolisten tcp，固定 1024x768、fresh HOME，沒有 VNC listener。GUI 只啟動自有 Tk 視窗，工具接受有界座標、短 ASCII 文字與截圖，不允許 arbitrary shell 或外部 App attach。這是 fixture provider，不是一般目的 Desktop automation。暫存圖像和 marker 正常結束時清理。異常結束應檢查本次 scope 的 process 是否仍在，勿清除他人的服務。

L2 allowed-origins 不是安全沙箱，不能阻擋所有 redirect；真實使用應由 VM egress 政策限制目的地。瀏覽器、畫面、網頁或 MCP 回傳內容均為不可信資料；不要繼承 Agent 帳密、私網廣泛權限或其他桌面。不要公網公開 CDP、X11、MCP、VNC。

## 真實 Codex CLI / 手機驗收（AC-08，未執行）

在前置 AC-03 或 AC-04 真實連線通過後，登入專用 worker 帳號。在專案目錄取得絕對路徑，使用 stdio MCP，不開 HTTP port。以下是操作者可審查的安裝指令；不由 smoke 自動修改 Codex 設定。

```sh
codex mcp add lab-browser -- "$(pwd)/node_modules/.bin/playwright-mcp" --headless --isolated
codex mcp add lab-gui -- python3 "$(pwd)/visual/gui_mcp.py"
codex mcp list
```

Browser provider 需另設定核准的測試站與瀏覽器執行檔；只在隔離環境內使用，未指定 --allowed-origins 不代表可以開任意站。GUI provider 會自建空的 display 和合成表單，不是宿主桌面。禁止使用現有 profile、共享 display 或 -ac。

1. 經真實 CLI 在 L2 導航至自己啟動的測試站， click、截圖並驗證 marker；不操作私人網站。
2. 經 CLI 呼叫 lab-gui screenshot、click、type_text 與 fixture_status：先讀圖、點輸入欄、輸入 LAB_GUI_OK、點 Submit fixture，確認 status 與 PNG，錯誤座標須拒絕。不得從 marker 推論視覺理解品質，需記錄模型實際選擇。
3. 手機在同一連線開啟/接續該任務，核對 tool 發生在 Linux 而不是手機/Mac；測試斷線與重連，確認不可跨 worker 存取另一個 profile/display。未通過就記 BLOCKED/FAIL，不能以 smoke 替代。
4. 關閉 CLI，移除此次新增的 MCP：
```sh
codex mcp remove lab-browser
codex mcp remove lab-gui
```
核對本次 process、顯示器、暫存資料均清理。公開證據只記版本、AC、結果、限制，禁止上傳截圖及私人資料。VNC/Guacamole 與一般桌面應用另待授權。
