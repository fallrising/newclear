# CyDrive lab

固定 [lp1688/CyDrive](https://github.com/lp1688/CyDrive) 的本機試用。
主線與證據見 [SUCCESS](SUCCESS.md)、[SDD](SDD.md)；文件檔位未分級。

**目前不建議拿它當唯一備份。** 原版 Web UI／WebDAV 基本讀寫可用，
但已重現上傳失敗刪除暫存、網頁假成功、分塊覆寫下載舊內容等問題。
沒有真 Telegram bot 憑證，因此本輪沒有驗證雲端傳輸；以下 demo 只存本機合成資料。

## 重跑與試介面

Linux、Python3.12、Git、venv；依賴用 [版本鎖](requirements.lock)，來源與 MIT 授權
用 [upstream lock](upstream.lock.json)／[授權副本](UPSTREAM-LICENSE) 固定。
此 lock 固定套件版本，未鎖各平台 wheel hash；目前只驗 Linux Python3.12。

```sh
cd labs/cydrive-lab
make prepare   # 下載固定來源、建立 .venv、安裝依賴；只有這步需要網路
make check     # 來源拒跑測試 + 原版11項測試
make run       # 9項實驗，3項正常行為、6項已知缺陷重現
make demo      # 原生網頁，預設127.0.0.1:3000，帳密印在終端機
```

`make demo` 後在同一台電腦開 `http://127.0.0.1:3000`。Cloud 個人預覽可用
`.venv/bin/python lab.py demo --host 0.0.0.0 --port 3000`，再走環境的 authenticated HTTP preview。
不對公網發布、不掛載磁碟、不啟動原版 CLI。原版 UI 仍有 cloud／syncing 字樣，頂部黃色
`LOCAL-ONLY LAB` 橫幅才是本 demo 的實際邊界；Telegram disabled。
Ctrl+C／SIGTERM 清理本次資料；強制 kill 可能留下一份忽略的 build/demo-*，可在停止後清理。
喚醒重啟會產生新資料與新密碼。請只上傳可丟棄的測試檔。

`CYDRIVE_SOURCE` 可指向另一份固定 SHA 的乾淨 checkout；不接受錯版／改過的來源。
`make check`／`make run` 不下載，使用 Python audit hook 限制 outbound 為 loopback；
這是後端程序內防誤用，不是 OS network isolation，也不限制瀏覽器；原版頁面會請求外部CDN字型／圖示。
原版公網 IP helper 在檢查中會退回本機值。
JSON 產出於 `build/upstream-report.json`、`build/report.json`，不含真帳號或 token。

## 試用結果

| 場景 | 結果與邊界 |
| --- | --- |
| 原版11測試 | 通過；SQLite、cache、分塊、加解密往返、API auth 等；未連 Telegram |
| Web UI | 真 HTTP 上傳／列檔／下載／Range／刪除、未授權與 traversal 拒絕通過；本機 cache |
| WebDAV | 真 HTTP auth、MKCOL、PUT、PROPFIND、GET、Range、DELETE 通過；本機 cache |
| 普通／分塊上下載 | 真上游方法 + 記憶體 transport 往返一致；不代表 Telegram 整合 |
| 上傳錯誤 | 模擬 send_file 失敗，來源暫存仍刪除；網頁回200及success但資料不存在 |
| 分塊覆寫 | 第二次上傳回成功，下載卻得到第一次內容；metadata conflict回傳0，chunk parent接錯 |
| 缺分塊 | metadata需要兩塊但只有第一塊時，下載仍回成功，內容不足 |
| 巢狀檔名 | 網頁以basename操作；`/docs/same.txt` 的下載／刪除碰到 `/same.txt` |
| 刪除 | 刪本機metadata/cache，不呼叫Telegram delete_messages；不是雲端抹除 |

缺陷測試通過表示問題被重現，不能當成功功能。完整 [實跑紀錄](docs/evidence/README.md)
包含來源與報告。另由原碼檢查發現：WebDAV讀取先完整下載至cache；CLI沒有啟動watcher／補送佇列。
「零佔用」「斷線續傳」「無限可靠儲存」不能由本輪結果支持。

## 下一個真雲端試用的缺口

要繼續測 Telegram，需一個專用測試 bot、由持有人啟動對話及提供 Chat ID，憑證僅放私有
設定／環境秘密，勿提交到此公開 repo。之後才測真實上傳、清cache後下載、重啟還原及網路失敗。
目前沒有執行真雲端寫入，也未驗Windows掛載、2GB以上大檔或效能／封號風險。
