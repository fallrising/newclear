# 隔離 Linux Worker 操作實驗

以下是真實驗收步驟，**未在真實宿主執行**。只限經授權的 disposable VM 或開發節點。所有 host、user 和路徑均為通用範例，勿把真實連線資料寫入公開 evidence。

## A. Remote SSH 基線

1. 建立獨立非 root 帳號，移除廣泛 sudo、Docker socket、私人 secrets 存取。確認其工作區為專用測試 Git repo、SSH 僅限私網 ACL，確認 SSH host key。不要改正式 host 或全域 sshd 設定。
2. 從官方 Releases 下載經審核的固定版本及相符架構 CLI，依官方發布的完整性資料核對；若沒有可驗證來源則停止。將 binary 放到該帳號的 PATH（例如 user-local bin），不執行未審查的一鍵腳本。
3. 以該帳號執行 `codex --version`。在個人 ChatGPT 安全設定確認 device code 登入是否可用，再執行 `codex login --device-auth`，自行完成一次性登入；不要把 code 或 auth cache 分享。使用 ChatGPT 訂閱登入而非另外啟用付費 API。
4. 執行 `python3 preflight.py`，不具備條件就停止。桌面控制端配置 OpenSSH：

```ssh-config
Host lab-worker
    HostName worker.example.invalid
    User worker
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    ForwardAgent no
    StrictHostKeyChecking yes
```

以控制端原有可信渠道預先核對並加入 host key；替換為授權的私網名稱與專用帳號，不能放寬 strict checking。
5. 手動執行 `ssh lab-worker 'command -v codex >/dev/null && codex --version && codex login status'`，確認非互動 login shell 的 PATH。Desktop Settings → Connections → SSH → Add，選擇合成測試 Git repo。使用 App 建立新任務。
6. 指示 Codex 只在該 repo 建立一個 marker 檔（內容 `LAB_OK`），執行專案的測試並回報結果。使用人工 SSH 在該 repo 檢查 marker、git diff、測試結果，確認本機未產生同一檔案。不 push、不 merge。
7. 手機透過已登入同帳號的桌面 host 重開該任務，追加指令讀取 marker 並回報，核對無須額外 Linux 桌面。中斷、重連桌面 SSH 後重新確認檔案、thread 可存取狀態；桌面不在線的行為另記錄，不預設 session 永遠持續。
8. 選配：相同 Git repo 與子目錄在兩端存在時，測試手動 Handoff，核對工作樹、branch 與修改，記錄實際限制。不要遷移私人材料。

## B. Headless Relay（experimental）

先確認 `codex remote-control --help` 與官方 CLI reference；必須由 owner 另授權啟動與配對。不要公開 app-server port。

```sh
codex remote-control start
codex remote-control pair
```

若 pairing code 可用，只在可信官方客戶端輸入，不記錄 code；若客戶端不提供相容入口或帳號拒絕，記為 blocked，不逆向或繞過。驗證 marker 工作流、客戶端重連；停止並重新啟動後，記錄是否需新配對以及工作狀態。最後執行：

```sh
codex remote-control stop
```

確認客戶端不再可控制；依官方 UI 移除配對。若 daemon 不支援 foreground/managed 模式，不自行增加 systemd 服務。A 的 SSH 基線與 B 的實驗結果分開。

## 回滾與驗收記錄

從 App 移除本次專案連線；停止任務、取消配對。若此次專用 CLI 登入無需保留，手動 `codex logout`。在自有 disposable scope 內審核並清理 marker，停止 VM 需另確認。不能以回滾為理由刪除其他工作區或全域憑證。

只記錄 UTC 時間、OS/架構、CLI/App 版本、AC ID、PASS/FAIL/BLOCKED/SKIPPED、操作方法與是否位於遠端、預期/實際結果、清理狀態。不得記錄 hostname、私有 IP、使用者、絕對路徑、auth、code、token、原始含秘密 log 或私人 repo。若缺真實宿主則保持 pending。

## C. 視覺工具擴充

另見 [L2/L3 Visual Worker](visual-workers.md)。實驗只接合成應用；不授權公網服務、現有桌面或私人瀏覽器 profile。
