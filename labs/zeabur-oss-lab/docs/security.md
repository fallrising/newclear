# Zeabur OSS：安全事件與內網邊界

研究日期：2026-12-28（Asia/Singapore）。這份是唯讀研究；未部署、未執行攻擊、未建立或開啟管理員設定連結。尚未做完整安全稽核。

## 1. 版本必須分開記錄

- GitHub releases/latest 回傳 stable `v0.3.15`，發布於 2026-12-23；tag 指向 `d46233e4f3ad2f66e084efd0e9fa492bc5372f64`。
- 本次讀取的 main：`3227e9b2a993164956b0ba3e8784c9fa31e96ad6`。
- stable Chart 0.3.15 依賴 Zeabur Identity 0.3.16；不能把兩者版本寫成相同。
- `SECURITY.md` 只支持 latest stable，舊版及 prerelease 不回補安全修正。未來部署當天重查 stable、chart dependencies、digest、修復狀態；本次 pin 供研究重現，不代表建議屆時部署舊版。

來源：

- <https://github.com/zeabur-oss/zeabur/releases/tag/v0.3.15>
- <https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/Chart.yaml>
- <https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/SECURITY.md>

## 2. 「被攻破」可確認的範圍

官方 August 2026 和 October 2026 事件報告確認商業 Zeabur 平台遭入侵，涉及 shared clusters、部分 GCP Dedicated Servers、平台資料庫與憑證。這些報告不能直接作為「目前 Zeabur OSS 的固定版本已確認被同一漏洞攻破」的證據。

可以轉化為 lab 驗收的教訓：不要把長效高權限憑證以明文放在 Git／環境變數或可被同一權限讀取的備份裡；必要恢復材料應加密、分權保管；限制管理 API 的網路來源；內網節點加入權限不能連帶授予資料庫與所有控制面權限；避免共用高權限帳號；撤銷時要處理副本與備份，不只換最外面的 key。

來源：

- <https://zeabur.com/blogs/august-2026-security-incident>
- <https://zeabur.com/blogs/october-2026-security-incident/>

未能從可讀取的 GitHub Security advisories 頁取得完整公告清單；不能聲稱 OSS「沒有已知漏洞」或「已通過安全稽核」。

## 3. stable 文件有已知錯誤，應以實物與修正文為準

| 項目 | v0.3.15 文件／實物 | main 的修正或新能力 | lab 處理 |
| --- | --- | --- | --- |
| 面板 ServiceAccount | 舊 security 文件宣稱無 Role、無 token；同 tag `serviceaccount.yaml` 和 `terminals.yaml` 明示 deployment 投影 token，並在 terminal namespace 給 RoleBinding | #2224／#2248 修正文，後續 main 有更多可調 ownAccess | 不宣稱面板無權限；逐個檢查實際 RoleBinding 與 token mount |
| 管理員登入 | 舊 security 文件寫只允許 passkey | #2248 改為預設 passkey 或 password + authenticator code；#2286 指出舊 admin-aal3 設定不能當成已生效證據 | 管理員因子政策必須實際登入驗收，不憑 UI 開關 |
| 私網安裝章節 | stable existing-cluster 文件沒有新 private-install 段落 | main 已描述 DNS-01／專用 private CA、內部 discovery | 將 main 的做法標為設計參考；對部署當天 stable 實物再驗證 |
| Traefik Middlewares | stable 沒有 12/28 新增政策 | #2387 增加禁止一般專案建立 plugin／forwardAuth 的 admission policy | 不將 main 新防線當作 stable 已具備 |
| 安全 UI 判讀 | stable 的部分 scan/profile 判斷已有錯誤報告 | #2255、#2321、#2307 在 stable 發布後合併修正 coverage、image 身份與 Strict profile | 不把綠色圖示當驗收；用實際 manifest／掃描對象／生效設定佐證 |

具體來源：

- <https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/templates/serviceaccount.yaml>
- <https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/templates/terminals.yaml>
- <https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/templates/catalog.yaml>（同一 stable 也授權讀寫特定 catalog ConfigMap；`get`／`patch`、限 `zeabur-catalog`）
- <https://github.com/zeabur-oss/zeabur/issues/2224>
- <https://github.com/zeabur-oss/zeabur/pull/2248>
- <https://github.com/zeabur-oss/zeabur/pull/2286>（讀取時為 open draft，不能當已發布功能）
- <https://github.com/zeabur-oss/zeabur/pull/2387>
- <https://github.com/zeabur-oss/zeabur/pull/2255>
- <https://github.com/zeabur-oss/zeabur/pull/2321>
- <https://github.com/zeabur-oss/zeabur/pull/2307>

## 4. 私網 TLS／OIDC 的必要 gate

下列來自 main 的 private-install 章節及 security 文檔，適合納入後續實驗 runbook；此次未在主機驗證。

1. 面板 `publicUrl` 與 Identity `identity.issuer` 的兩個主機名，使用者瀏覽器、Pod 及相關控制平面都要能解析且連通；只設定瀏覽器 hosts 不足以建立登入鏈。
2. 使用自己的公開網域配 DNS-01，可讓服務維持私網，無須為 HTTP-01 開放公共 TCP 80。DNS API token 只給所需 zone／操作，不進 repo。
3. 另一選擇是專用 private CA；不要把公司／個人主根 CA 私鑰放進 lab。CA signing key 會入叢集，開發者可能能申請憑證；瀏覽器／OS 必須信任 CA，passkey 需要有效受信任的 HTTPS origin。
4. 私網流程的 `zeabur-identityctl kube-config` **不要加 `--discovery public`**；內部 discovery 將 CA 納入 kube-apiserver 信任設定。每個控制平面都要處理，保留可恢復的既有 kubeconfig 與變更前設定。
5. 應區分「瀏覽器到 Identity 的 HTTPS」與「kube-apiserver 到內部 discovery 的 HTTPS」。面板能開並不代表 Kubernetes 已接受 OIDC token。
6. 不用 `curl -k`、停用 TLS 驗證或 `noTLSVerify` 當作驗收通過。官方頁面的 Cloudflare Tunnel 範例不是這次 Tailscale 私網 lab 的預設路徑。
7. Helm version、Identity CLI／server、Kubernetes、Helm-controller、Ingress、cert-manager 與 CA issuer 需記錄相容性；main 文件要求 K8s >= 1.34 與 Helm 4；v0.3.15 文件寫 >= 1.30。部署時要依實際 Identity CLI 產出的 AuthenticationConfiguration API version 與 Kubernetes 支援情況核對，不可僅取較低門檻。

來源：

- <https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/docs/zh-TW/install/existing-cluster.mdx>
- <https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/docs/zh-TW/reference/security.mdx>
- <https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/deploy/chart/zeabur/values.yaml>

## 5. 「僅內網」仍需驗證的控制面與資料面

- Tailscale 只限制能連到登入頁的人，不替代 Identity／Kubernetes RBAC；禁止 Funnel。新 lab 節點應以最小 tailnet grants／ACL 加入，不繼承所有既有內網主機的管理能力。
- TCP 443 同時承載面板及應用路由，關閉公共 443 也會影響服務；此 lab 本來就選全部私網，需記入設計。
- kube-apiserver 通常 TCP 6443，不經過面板。只許節點、必要管理端與已批准 runner；K3s worker 加入也使用 6443。RKE2 加入 TCP 9345 也只許節點。
- 列舉 Service 的 NodePort／LoadBalancer、hostPort、IPv4／IPv6、CNI 及 host firewall 規則；從 tailnet 外部實測拒絕連線。只看 `ufw status` 或面板登入頁不足。
- 官方專案 NetworkPolicy 主要限制 ingress；egress 預設不限制，允許平台 namespaces 與 kube-system 進入。NodePort、LoadBalancer、公開域名仍可通；平台 webhook 可能能達各專案。不要將其寫成強多租戶隔離。
- K3s 與 RKE2 的相關 CNI 支援政策；KubeSolo 的 bridge CNI 不執行 NetworkPolicy。這個 lab 應選會執行政策的組合，並以兩個低權限測試專案驗證允許／拒絕路徑。
- 官方明示整個叢集是一個信任範圍，沒有跨不信任團隊的隔離保證；Developer 可讀專案 Secret、使用 ServiceAccount、exec，甚至修改自己專案 NetworkPolicy。實驗資料用假資料與最小權限 token。
- Server／node terminal 以 privileged Pod、host PID/network/IPC 與主機檔案系統提供 root。這是主機級變更，必須單獨報告並等待批准；不能因 UI 有 Review changes 就以為 terminal 也受該 gate 保護。

補充 primary sources：

- <https://docs.k3s.io/installation/requirements>
- <https://kubernetes.io/docs/concepts/services-networking/service/#type-nodeport>
- <https://kubernetes.io/docs/concepts/services-networking/network-policies/>

## 6. 安裝及後續驗收建議

- `helm install` 成功不足：stable 的 `zeabur-components` bootstrap Job 使用臨時 cluster-admin ClusterRoleBinding；成功後才以 `--revoke` 移除。驗證 Job Complete、cert-manager/Identity 就緒以及該 binding 不再存在；失敗時先讀日誌與現況，不自動 uninstall/reinstall。
- 管理員 bootstrap 連結一次性、24 小時失效；只私下交給使用者，Agent 不開、不抓取、不貼 public repo／PR。公開報告只能寫「已交付／待建立」，不得含完整 link/token。
- 管理員日常工作分離一般帳號。驗收 Viewer 無法讀 secrets/logs，Developer 僅自己專案可操作，未授權專案拒絕；檢查 chart 實際 RoleBindings。
- 預覽後再改動 live object，應觀察 version conflict／重新預覽流程；多物件 apply 不是交易，部分成功需完整列出，而非回報全部 rollback。
- 備份需包含工作負載資料、叢集狀態與恢復所需材料，敏感材料分開保管；在獨立 VM／VPS 實際還原才算通過。不要把 root／磁碟取得者仍拿得到同機 key 的情境，稱為由 at-rest encryption 完全防住。
- 任何 host／K8s／DNS／TLS／防火牆／付費資源變更前，提出具體 diff、影響、回退、驗收並等待使用者；本次 repo 文件工作不啟動任何部署。

bootstrap 實物來源：

- <https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/templates/components.yaml>

## 7. 值得吸收的設計亮點（有明確限制）

- 以使用者自己的 Kubernetes 身份操作，RBAC／admission 交給 API server，不由面板另造一套權限資料庫；但面板被接管時仍能操作正在使用中的登入身份。
- Plan／preview／dry-run／resourceVersion 前置條件形成可審核變更流程；應復刻它的狀態與失敗語義，不只複製 UI 確認框。
- 視覺化網路／依賴圖與 gaps 診斷可作為 deterministic 工具層，交給 AI 讀取與提議；讀取、提案、批准、執行仍應分權。
- 暫時 tools Pod 保存 scoped token、結束清理；這可借鑑為 ephemeral executor，但需限制誰能 exec tools namespace 與 host terminal。

## 8. 上游安裝 prompt 與本次 lab 的差異

上游網站 prompt 原始碼位於 `zeabur-oss/website`，本次讀取 revision `50f701d772ea187fa51b1dd3a0423b96c17de1a2`：

- <https://github.com/zeabur-oss/website/blob/50f701d772ea187fa51b1dd3a0423b96c17de1a2/public/zh-TW/prompts/vps-cluster.md>
- <https://github.com/zeabur-oss/website/blob/50f701d772ea187fa51b1dd3a0423b96c17de1a2/public/zh-TW/prompts/create-hosts.md>

完整讀取副本只存在 scratch：`vps-cluster.md` 和 `create-hosts.md`。不建議將全文鏡像到 lab，以免來源變動後混淆。

- 上游預設 Agent 以 SSH 調度主機，本次必須改成使用者的 Controller／MCP Gateway 或使用者執行命令的流程，且每個寫入先等批准。
- 上游預設開公共 22/80/443、公網 sslip.io、公網 A/AAAA 與對 wg0 全允許；private-only lab 要明確覆寫為 tailnet／節點來源限制、DNS-01 或私有 CA，驗收 IPv4 與 IPv6。
- 上游說 Zeatend telemetry 預設開啟；此次不得默默承襲，先核對當時版本的 telemetry 文件、送出內容、關閉設定及使用者選擇。
- 上游將 admin 連結寫入主機上 root-only 0600 檔案，請使用者自己讀取；Agent 不讀、不開、不把完整連結貼進 public artifact，成功登入後刪除檔案也先批准。
- 上游說 RKE2 三台控制平面任一台故障仍可用；lab 應分別驗證控制平面 quorum、Ingress、單副本面板排程、DNS 行為、應用資料儲存。三控制平面／DNS round-robin 不等於整體業務高可用。
- 原備份 gate 只有備份成功；本 lab 加上隔離環境恢復驗證。原防火牆退路是計時停用 firewall；不可不評估暴露面就照抄，優先要求獨立 console 和已核對的精確 rollback。

研究限制：未嘗試可利用性、未執行上游二進位／安裝腳本、未驗證任何 VPS，目前所有 runtime／私網／登入／恢復驗收均為待做。

## 上游 prompt 與此 lab 的差異

上游 [VPS prompt](https://github.com/zeabur-oss/website/blob/50f701d772ea187fa51b1dd3a0423b96c17de1a2/public/zh-TW/prompts/vps-cluster.md) 預設直接 SSH、公開 TCP 22/80/443、公網 DNS、開啟 Zeatend telemetry，並對 wg0 全允許。這些是來源的選擇，不是此 lab 的授權。此處改由 Controller／Gateway 或使用者執行、管理與服務皆私網、逐步批准。遙測／更新檢查／Catalog 下載分開決策，不能把關 telemetry 說成離線。

上游以暫時停用／清空防火牆作鎖機退路；本 lab 要求恢復預先保存的確切規則並保留控制台通道，不把全開網路當預設回退。DNS 多 A 記錄、三個 control-plane 或 Longhorn 本身均不能單獨證明面板與資料高可用。

操作 gate 見 [runbook](private-vps-runbook.md)，可重現的允許／拒絕與恢復驗收見 [experiments](experiments.md)。
