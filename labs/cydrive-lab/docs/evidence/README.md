# CyDrive 試用證據 — 2026-12-28

## 來源與範圍

- newclear 基準：`ae4da61064fb7faa35e2d2df931a45f6616b5c3f`。
- CyDrive：`1f6169f9cb274c7f51a483d983c656e2498db2b4`；來源、MIT副本與授權摘要見
  [lock](../../upstream.lock.json)。未修改上游。
- 已讀基準根 AGENTS、README、project-success、taxonomy、portfolio-doc-tiers、monorepo-ci，
  以及新 lab 的 [SDD](../../SDD.md)；交付沿用根 AGENTS 引用的共用政策。
- Linux、Python3.12.14；精確依賴版本見 [requirements.lock](../../requirements.lock)。
  原版 tests 與本機 HTTP 都執行真上游程式；只有 Telegram transport 在 probes 使用記憶體替身。
  不建立 Telethon client/session、不用 token、不發訊息、不掛載磁碟、不修改 registry。

實驗／demo候選commit：`e7f68a6d78836becb65a779a0b28c1073c8a106f`。其後若只補證據／索引，不改runtime。

## 本機命令與結果

所有 make 命令 cwd=`labs/cydrive-lab`；根檢查 cwd=repo根目錄。
shell預設 sandbox無法連下載proxy／建立localhost socket，經命令工具核准在外層執行。
未更改代理、TLS、權限或來源程式來讓測試通過。

| 命令／操作 | 結果 |
| --- | --- |
| `make prepare` | 成功；真fetch固定SHA、建立venv、32個精確版本依賴、pip check通過 |
| `make check` | 成功；1個source guard regression（乾淨／tracked污染／untracked污染／錯版）及原版11項測試 |
| `make run` | 成功；9項，3個功能場景、6個已知缺陷觀測；不是9個產品功能通過 |
| headless Chromium | 原生dashboard上傳合成txt、列檔、下載bytes、搜尋、刪除、local-only橫幅通過；pageerror為0 |
| demo重複啟動／port衝突 | 保留原始OSError98，既有登入檔bytes不變；未留下新demo暫存 |
| 非loopback HTTP | 200；`is_configured=false`、Telegram disabled |
| `python3 scripts/check_indexes.py`（CI相同opencc依賴） | 66個項目契約、9個llms檔、0錯誤 |
| `python3 .github/scripts/check_workflows.py --cache-dir <task-cache>` | actionlint1.7.12、51個根workflow通過 |
| `git diff --cached --check` | 通過 |

[上游報告](upstream-report.json)、[probe報告](report.json)、[瀏覽器報告](browser-report.json)。
瀏覽器用預裝Playwright及系統Chromium，非CI gate；CDN字型／圖示為此檢查阻擋，
截圖因此沒有圖示字型，不是產品樣式驗收。截圖只留忽略的build/dashboard.png。
demo在個人HTTP預覽3000啟動，喚醒會重新建立一次性資料與密碼；沒有公網部署。

## 缺陷觀測

| 原版行為 | 實驗與意義 |
| --- | --- |
| upload finally刪除來源 | `send_file`拋合成OSError，真`upload_file`回None且來源消失；dashboard真HTTP回200、success，DB/cache都沒有檔案 |
| 分塊覆寫 | 合成A、B各約1MB兩塊；第二次upload回成功，但真download回第一次A內容 |
| metadata conflict | 真SQLite upsert第二次回0，持久record ID仍為原值；chunk掛到錯parent |
| 缺chunk | size16、兩塊宣告但僅一塊8bytes；真download仍回True，只產生第一塊 |
| 巢狀basename | `/docs/same.txt`的前端動作參數只有same.txt，HTTP下載根檔，刪除也刪根檔 |
| 刪除 | 真handler刪DB/cache；transport替身的delete_messages沒有被呼叫 |

可對照固定原碼：
[upload/download](https://github.com/lp1688/CyDrive/blob/1f6169f9cb274c7f51a483d983c656e2498db2b4/cydrive/telegram_client.py)、
[DB](https://github.com/lp1688/CyDrive/blob/1f6169f9cb274c7f51a483d983c656e2498db2b4/cydrive/database.py)、
[Web UI](https://github.com/lp1688/CyDrive/blob/1f6169f9cb274c7f51a483d983c656e2498db2b4/cydrive/web_ui/app.py)、
[前端](https://github.com/lp1688/CyDrive/blob/1f6169f9cb274c7f51a483d983c656e2498db2b4/cydrive/web_ui/static/js/app.js)。
此外程式檢查（沒有聲稱runtime已驗）發現WebDAV讀取會完整hydrate cache，
CLI未啟動watcher／離線補送掃描，故不能採信「零佔用」及自動斷線續傳。

## CI、獨立審查與未驗範圍

[PR1358](https://github.com/fallrising/newclear/pull/1358)；[獨立複審ACCEPT](review.md)。
候選`37b39e55c3b8f9fb8abb79815a6ab7b7dcefd7a0`的遠端CI全部success：
[CyDrive lab](https://github.com/fallrising/newclear/actions/runs/52307291216)、
[project contracts](https://github.com/fallrising/newclear/actions/runs/52307290987)、
[llms](https://github.com/fallrising/newclear/actions/runs/52307291010)、
[workflow lint](https://github.com/fallrising/newclear/actions/runs/52307290979)。
其後只補文件與證據；最終候選CI與正常合併由PR／任務板回讀記錄。
真Telegram整合、2GB以上檔案、Windows掛載、重啟後雲端還原、效能及帳號風險均未驗。
建議只用可丟棄資料探索介面，不拿本版當唯一備份。未發布usable tag。
