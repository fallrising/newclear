# CyDrive lab — 固定來源的試用實驗

Owner 直接要求在 newclear 開 lab，試用 [lp1688/CyDrive](https://github.com/lp1688/CyDrive)。
本輪回答：這個版本的 Web UI／WebDAV 能否實際讀寫？失敗時會發生什麼？

## 範圍與驗收計畫

固定 MIT 上游 commit `1f6169f9cb274c7f51a483d983c656e2498db2b4`，不改上游程式。
Linux、Python 3.12；依賴版本鎖定於 requirements.lock。prepare 才下載與安裝，
run/check/demo 只用已準備來源。來源錯版或 tracked/untracked 污染必須拒跑。

| AC | Given / When / Then | 驗證 |
| --- | --- | --- |
| AC-01 | Given 固定來源與依賴，When prepare/check，Then 核對 SHA、乾淨工作樹及授權，錯版／污染拒跑。 | source guard、版本 lock |
| AC-02 | Given 合成檔案與沒有 Telegram 的本機服務，When Web UI／WebDAV 真 HTTP 讀寫，Then 核對 auth、內容、目錄與刪除結果。 | 上游測試、協定 probes |
| AC-03 | Given 合成傳輸失敗／階層與分塊資料，When 呼叫真上游方法，Then 保留成功與已知缺陷的可重現觀測。 | 只在 Telegram transport 邊界使用 fake，不代表雲端驗收 |
| AC-04 | Given fresh demo scope，When 啟動／結束，Then 可試原生 dashboard，顯示 local-only 標示、無真 token／掛載、後端無外部連線、暫存可回收。 | HTTP demo smoke |
| AC-05 | Given 完整 checkout，When 本地 gates、獨立審查及 CI／PR，Then 記錄結果與真 Telegram 尚未驗的缺口。 | 根索引、path-scoped CI、審查與交付 |

## 邊界與失敗

demo 以 `telegram_engine=None` 啟動上游 dashboard，只有本機 SQLite/cache，
不是 Telegram 雲端。使用一次性合成資料、隨機 Web 密碼；資料位置在忽略的 build 下。
不啟動上游 CLI（避免自動掛載、registry 與真 Telegram），不使用既有 config/session。
Python audit hook 限制 runtime 的 socket outbound 為 loopback；這是程序內防誤用，
不是 OS 沙箱，也不限制瀏覽器的CDN字型／圖示請求。prepare 的 Git/pip 需要網路。

已知缺陷測試以 observed defect 為預期，通過代表問題重現，不能當產品成功。
任何 assertion／來源驗證失敗回傳非零。JSON 證據只含合成資料與測試名稱。

## 尚未驗證

環境沒有專用 Telegram bot 憑證，真雲端 upload/download、重啟還原、速率限制、
2GB 以上檔案、Windows 原生掛載與跨平台均未驗。這些不能以 fake 或離線 UI 取代。
本輪不修上游、不部署、不發 release／usable tag。
