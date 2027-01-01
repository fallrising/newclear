# 人工驗收與故障 runbook

本頁補足 [SDD AC-6](../SDD.md)；空白欄位代表尚未執行。不要把合成 fixture 的結果填成真實 VM／手機結果。驗收證據只含日期、環境類型、結果與去識別化截圖，不含 IP、私網主機名、密碼、token 或錄影內容。

## 先完成本機基線

在新 checkout 跑 `make check`、`make integration`。integration 使用獨立隨機 project，結束時刪除自己建立的資料。手動模式使用 `python3 lab.py init`、`python3 lab.py up --fixtures`、`python3 lab.py smoke`；確認 admin 與 viewer 的可見連線不同。

fixture 的 VNC 無密碼，只有隔離網路上的 guacd 可連。它不可被拿來當作真實桌面服務範本。真實 SSH、RDP、VNC 必須各自有目標服務、認證與身分驗證；Guacamole 是 gateway。

## 真實 SSH 與桌面

1. 選定自有可丟棄 VM 與非管理員目標帳號。記錄經可信任管道取得的 SSH public host key、RDP server 憑證／信任鏈與目標桌面類型。不要把第一次網路掃描當作主機身分信任來源。
2. 啟動 `python3 lab.py up --private-targets`。確認 guacd 的容器路由能到目標、DNS 名可解析；Docker Desktop 的 VM 網路與 host 的 tailnet 路由可能不同。不要為了通路把 4822 或 DB port 發布至公網。
3. 以 `labadmin` 新增獨立名稱的連線，勿覆寫 `lab-*`。SSH 的 `host-key` 是完整 OpenSSH known_hosts 格式，例如 `目標主機名 ssh-ed25519 公開key`；hostname/port 必須與實際連線一致。從 trusted console 取得 key 後填入。
4. RDP 保持 certificate verification，不勾選忽略憑證。先建立可驗證的信任，成功後再換成不被信任的測試憑證，確認連線被拒絕。VNC 使用目標提供的認證與受保護傳輸；不要照搬 fixture 的無密碼設定。
5. 只授權 `labviewer` READ 到指定測試連線。確認它不能新增連線，也不能讀取其他連線；實際輸入、非敏感剪貼簿內容及目標帳號權限符合預期。

## 同一桌面與手機

先在 VM console 留一個無敏感資料的視窗／標記，再由 Guacamole 連入確認是否看到同一 session。RDP 可能建立新 session，VNC 也可能是虛擬 display；記錄實際服務配置，不把 gateway 的連通性推論成同一畫面。

若要跨裝置，先建立經同意的 private HTTPS 入口。手機上驗證登入、橫直向、縮放、軟鍵盤、長按／右鍵、中文輸入與重新連線。瀏覽器頁面關閉再開後，確認遠端程式生命週期與預期一致。記錄同一帳號兩個裝置同時登入及分享連線的實際行為。

## Tailscale Serve：選配，未執行

在已由 owner 管理的 Docker host 上，先確認 tailnet 存取範圍與當前 Serve 配置。依 [Tailscale Serve 官方文件](https://tailscale.com/kb/1242/tailscale-serve) 使用 localhost HTTP backend；保留 `/guacamole/` 路徑與 WebSocket 支援。

可審閱的示例是 `tailscale serve --bg http://127.0.0.1:18080`，再查看 `tailscale serve status`。這會更動該主機的 Serve 配置，執行前需按既有主機維運流程檢查目前用途；本 lab 沒有執行此命令。不要用 Funnel 替代 private 入口。若 Serve 曾有其他用途，回復原配置，勿直接全域 reset。

## 失敗與資料生命週期

| 情境 | 預期行為／處理 |
| --- | --- |
| Web port 已被占用 | 啟動失敗；選另一個空白 lab 的 port，勿停止不屬於此 lab 的程序。 |
| DB 初始化中斷 | Web 不開啟；資料庫交易回滾。保留 `.state` 後重新 `up`，不手動放行 default admin。 |
| SSH key 更換 | 原本的 trusted host-key 導致拒絕；經 trusted console 核對新 key 後才更新。 |
| 目標服務停止／網路中斷 | 連線失敗應對使用者可辨識；恢復服務後測試重連，不解除憑證驗證。 |
| 一般 `down` | named volumes 與 `.state` 保留；再次 `up` 後帳號與 connection IDs 保持。 |
| 要刪 lab | `status` 核對隨機 project，執行 `reset --confirm <完整project>`；只刪本 lab。 |
| state 損壞／遺失 | 工具拒絕猜測 project 或旋轉憑證；從可信任備份恢復，不執行全機 prune。 |

## 分享、錄影與敏感資料

此 lab 不掛 recording volume，也不預先啟用分享 profile。若後續要測試，先只用合成內容，定義觀看者、保存期間與刪除路徑；錄影與目標連線密碼可能含敏感資料，不能放 Git、CI artifact 或公開 issue。檔案傳輸與剪貼簿也要獨立驗證使用者權限及預期限制。

## 驗收紀錄

| 項目 | 日期／環境 | 結果 | 證據或剩餘問題 |
| --- | --- | --- | --- |
| 真實私網 SSH、正確／錯誤 host key | 未執行 | 未驗證 | 需可丟棄 VM |
| 真實圖形桌面與同一 session | 未執行 | 未驗證 | 需目標 console 比對 |
| RDP trusted／untrusted certificate | 未執行 | 未驗證 | 需受控測試憑證 |
| 手機鍵盤、觸控與重連 | 未執行 | 未驗證 | 需真實手機 |
| 目標故障與恢復 | 未執行 | 未驗證 | 需可控目標服務 |
| 分享／錄影邊界 | 未執行 | 未驗證 | 選配；先用合成內容 |
