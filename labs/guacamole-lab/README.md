# Guacamole lab

用瀏覽器連入 SSH 與圖形桌面的本機實驗。核心是官方 Guacamole Web app、guacd 與 PostgreSQL；可加一個完全合成的 SSH/VNC fixture。對應 [issue #1367](https://github.com/fallrising/newclear/issues/1367)，固定驗收見 [SDD](SDD.md)，目前證據與缺口見 [SUCCESS](SUCCESS.md)。

這是可自行啟動、可保留資料再重啟的 lab。真實私網 VM、手機操作、同一桌面接管及 RDP 憑證驗收仍需 [runbook](docs/runbook.md)。本元件不部署既有主機，也不改 Tailscale 設定。

## 開始

需要 Linux 或 macOS 的本機 Docker Engine／Docker Desktop、Compose v2、Python 3.10+；協定 smoke 另需 Node.js 24+。`check` 的 Node syntax check 也需要 Node。遠端 Docker context 會被拒絕。首次啟動需要拉映像；啟用 fixture 還會下載 Debian 套件。

```sh
cd labs/guacamole-lab
make check
python3 lab.py init
python3 lab.py check --docker
python3 lab.py up --fixtures
python3 lab.py status
python3 lab.py smoke
```

開啟 <http://127.0.0.1:18080/guacamole/>。在可信任的本機編輯器中開 `.state/credentials.json`，以 `labadmin` 搭配 `admin` 欄位的密碼登入，或以 `labviewer` 搭配 `viewer` 欄位登入。檔案沒有預設共用密碼；不要將內容貼入 issue、聊天、CI log 或 shell command。

管理員可見保留名稱 `lab-ssh`、`lab-vnc`、`lab-denied`；一般使用者只能看前兩者。`lab-denied` 是刻意無法連到的權限負向案例。工具會維護這三個測試連線，請勿拿它們填真實主機資料。`up` 不加 `--fixtures` 時只啟動核心三服務，並停止既有 fixture。

若預設 port 已使用，第一次改用 `python3 lab.py init --port 18081`。再次 init 必須指定原本 port，且不會重設憑證；它會拒絕半套、被修改或過度開放的狀態檔。

## 拓樸與資料

```mermaid
flowchart TD
    B["本機瀏覽器"] -->|"127.0.0.1:18080"| W["Guacamole Web"]
    W -->|"database internal network"| D["PostgreSQL"]
    W -->|"proxy internal network"| G["guacd"]
    G -->|"fixtures internal network"| F["合成 SSH/VNC fixture"]
    G -.->|"--private-targets 選配"| T["自有私網目標"]
```

Web 是唯一發布至 host 的服務。guacd 的 4822、DB 的 5432 與 fixture 的 22/5900 都不發布。database、proxy、fixtures 三個後端網路均為 internal；只有 Web 額外連入非 internal 的 frontend，讓 Docker 能建立 loopback port 映射。Web 因此具有對外路由；本配置不承諾阻擋 Web egress。DB／guacd／fixture 不加入 frontend。Docker 管理者與本機使用者仍是受信任邊界；此配置不防範掌控 Docker daemon 的人。

| 位置 | 用途與生命週期 |
| --- | --- |
| `.state/` | 0700 目錄；隨機 project、密碼、private env files 為 0600，Git 忽略。Docker 環境會含密碼，不提供秘密管理服務。 |
| `<隨機 project>_database` | PostgreSQL named volume，保存帳號、權限、連線設定。`down` 保留。 |
| `<隨機 project>_fixture_keys` | 合成 SSH host key，讓 `down/up` 後仍能驗證同一主機身分。 |
| fixture `/tmp` | 當次 smoke 的唯一標記，用完刪除；桌面與檔案系統本身不承諾保留。 |

DB 首次建立時，工具從官方 1.6.0 Web image 讀取 PostgreSQL schema，透過 stdin 在單一交易內替換 `guacadmin` 為隨機密碼的 `labadmin`、建立無管理權的 `labviewer`，並建立非 superuser 的 application DB role。成功後才啟動 Web。失敗時不啟動未完成 bootstrap 的 Web。

`up` 會保留現有帳號與資料；它不輪替使用者自行更改的密碼。若在 UI 改了管理員／viewer 密碼，本地 `.state` 的 smoke 憑證也必須以受控方式同步，否則後續 `up`／smoke 會停止。不要直接編輯生成的 env files。

## 停止、重啟、刪除

```sh
python3 lab.py down
python3 lab.py up --fixtures
```

`down` 不刪 named volumes。重啟時 `--fixtures` 與 `--private-targets` 是明確選項，未指定代表不開啟。`status` 只印 project、URL、模式與服務狀態，不印環境變數。

只有確定不需要本 lab 資料，才以 `status` 顯示的完整隨機 project 名執行：

```sh
python3 lab.py reset --confirm guaclab-替換成實際十二位十六進位值
```

這會刪除此 project 的容器、named volumes 與 `.state/`。請勿改用全機 Docker prune。若 `.state` 遺失或損壞，工具會拒絕猜測或刪除其他 project；先從自己可信任的備份恢復狀態，再處理既有資料。

## 驗證分層

| 命令 | 驗證內容 | 不能證明的項目 |
| --- | --- | --- |
| `make check` | 私有／可重入 state、symlink/remote Docker 拒絕、預設網路與 port 政策、錯誤輸出不洩密、密碼格式與官方向量互通、語法 | 沒有啟動 Docker，不算認證或桌面 E2E |
| `python3 lab.py check --docker` | 真實 Compose 解析，使用 `config --quiet` | 不啟動服務 |
| `python3 lab.py smoke` | 真實 Web 登入、預設帳密拒絕、viewer 權限；fixture 模式另走 SSH/VNC WebSocket tunnel，以鍵盤操作寫唯一標記，並驗證 SSH key 不符被拒絕 | 沒有瀏覽器繪圖，不能證明手機 UX、剪貼簿或真實桌面接管 |
| `make integration` | 解析預設及選配 Compose 模型，於全新隨機 project 確認實際 loopback port 映射並跑兩次真 smoke，跨 `down/up` 比對 connection IDs，最後明確 reset 自有資料 | 選配外連模型只做解析，不啟動；不使用既有 lab 資料，要求沒有 `.state` 的 checkout |

CI 只應保留 sanitize 後的結果，不上傳 `.state/`、容器 env、`docker compose config`、原始 API body、完整服務 logs 或真實錄影。CLI 回錯誤階段、exit code 與固定錯誤分類；服務啟動失敗時最多再做三個各五秒的診斷，只印固定 service/state/health、exit code 與 fixture 的固定 stage／health reason。Web readiness 逾時時另做最多兩個各五秒的讀取，只輸出最後 HTTP 狀態、固定 transport 類別、服務狀態與 Web log 的固定布林特徵；原始 logs 不輸出。健康／readiness 檢查失敗仍回非零，診斷失敗不覆蓋原錯誤。分類只是定位線索，不宣稱已證明根因。在可信任環境進一步除錯時，先確認 log 不含敏感資料，再自行查看。

## 真實私網與選配功能

`python3 lab.py up --private-targets` 只為 guacd 加上可對外路由的 Docker network。這不是目的地 allowlist，也不自動讓 Docker 容器取得主機的 tailnet 路由。先確認 Docker host／虛擬機的路由、DNS、目標防火牆與 tailnet ACL，再按 [runbook](docs/runbook.md) 新增 SSH/RDP/VNC 連線。

Tailscale Serve 僅作可選 HTTPS 入口設計；runbook 提供人工步驟，本工具不會執行。SSO/TOTP、分享、檔案傳輸、錄影等 Guacamole 能力不是此 lab 的自動驗收範圍。特別是 Guacamole 不替真實目標建立桌面服務，也不保證 RDP/VNC 顯示的是使用者原本那個 session。

## 來源與版本

核心映像是 `guacamole/guacamole:1.6.0`、`guacamole/guacd:1.6.0`、`postgres:16.16-bookworm`。fixture 使用 `debian:bookworm-20261218-slim`。來源與實讀 Git blob hashes 在 [upstream-lock.json](upstream-lock.json)；目前固定的是 tag，沒有 registry digest，不宣稱完整 immutable build，fixture apt 套件也可能更新。

- [官方 1.6.0 Docker 說明](https://guacamole.apache.org/doc/1.6.0/gug/guacamole-docker.html)
- [官方 PostgreSQL 認證](https://guacamole.apache.org/doc/1.6.0/gug/postgresql-auth.html)
- [官方連線設定](https://guacamole.apache.org/doc/1.6.0/gug/configuring-guacamole.html)
- [guacamole-server](https://github.com/apache/guacamole-server) 是代理 daemon；瀏覽器 Web app 與認證模組在 [guacamole-client](https://github.com/apache/guacamole-client)。
