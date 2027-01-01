# 內網 VPS 部署 runbook

狀態：**M1 待批准、未執行**。這是下一次操作的決策與檢查順序，不是已測試的一鍵安裝器。先讀 [SDD](../SDD.md)、[版本差異](sources.md) 與[安全邊界](security.md)。

## G0：選路徑與建立私人執行紀錄

只問真正缺少的目標：本次要用哪個已批准的隔離 VPS／VM／叢集，以及操作通道。不要從舊對話推斷主機仍空閒，也不要把實際 IP、主機名或帳號寫進此公開 repo。使用已批准的 Controller／MCP Gateway；沒有通道時由 owner 執行命令並提供去敏結果。

| 現況 | 下一步 | 停止條件 |
| --- | --- | --- |
| 沒有主機 | 依 [create-hosts](https://oss.zeabur.com/zh-TW/prompts/create-hosts.md) 查當日官方價格與庫存，先報價 | 未批准前不建立資源；缺貨或超預算不自行換方案 |
| 有乾淨 VPS、無 K8s | 參考 [vps-cluster](https://oss.zeabur.com/zh-TW/prompts/vps-cluster.md)，先做 G1，再選 K3s／RKE2 | 發現既有資料、容器平台或其他用途時先評估，不能覆蓋安裝 |
| 已有 K8s | 依 [existing-cluster](https://oss.zeabur.com/zh-TW/docs/zeabur/install/existing-cluster.md)，直接核對相容性與 G2 | 不重裝 K8s；既有重要叢集不視為可拋棄 lab，先提出隔離目標 |

報價需含：供應商、區域、方案、vCPU／RAM／disk、台數、單價／總價、幣別、計費週期／按時計費條件、稅、流量、IPv4、備份／快照／負載平衡等未包含費用、官方來源與查價時間。每個付費附加項各自取得批准。

官方 create-hosts 的資源起點是映像檔部署至少 2 GiB、Git build 至少 4 GiB、常態 build 建議 8 GiB、disk 每台至少 30 GiB。它們是選型下限／建議，不能當本 lab 的實測容量。本 lab 建議先評估 4 GiB RAM 以上的單節點、現成映像與假資料，價格與可用記憶體以目標為準。

私人執行紀錄包含 target/context、目前資產、批准的範圍、還原點與每步結果；公開證據只保留代號、版本、結論及未驗原因。

## 每一個寫入步驟的固定格式

提出以下五項，等 owner 明確同意該步才執行：

1. **改什麼與為什麼**：目標代號、檔案／資源、使用的身分。
2. **具體指令或 diff**：版本、context、namespace 明確；秘密用私人檔案引用。
3. **影響**：可能中斷、權限擴張、費用、資料損失與外連。
4. **退路**：先保存何物、怎麼恢復、哪個通道仍可登入。
5. **驗收及停止點**：預期輸出、失敗時讀什麼、不自行追加的操作。

同意一個 step 不等於同意後面的 reboot、DNS 修改、cluster-admin 授權、uninstall 或主機購買。唯讀盤點可在已批准的通道進行；需要建立測試 Pod、執行 exec、server dry-run／webhook、port-forward 或掃描外部可達性時，先說明範圍並取得相應批准。

## G1：唯讀前置檢查

在私人執行端按需要逐條執行，不把整份輸出貼到公開 PR：

```sh
cat /etc/os-release
uname -m
systemctl --version
nproc
free -m
df -h /var/lib
timedatectl
swapon --show
ss -lntup
```

確認 systemd、受支援架構、可用資源、時鐘、既有服務、disk／backup 與維護窗口。swap、主機名、時間同步、防火牆或 OS 套件要改時另列 step，不在 preflight 偷改。

已有 K8s 時先確認精確 context，再使用明示的 context：

```sh
kubectl config current-context
kubectl --context "$LAB_CONTEXT" version
kubectl --context "$LAB_CONTEXT" get nodes
kubectl --context "$LAB_CONTEXT" get ingressclass
kubectl --context "$LAB_CONTEXT" get storageclass
kubectl --context "$LAB_CONTEXT" get pods -n kube-system
kubectl --context "$LAB_CONTEXT" get services --all-namespaces
helm version
```

`LAB_CONTEXT` 必須由私人紀錄確認，不允許空值或沿用未知預設。核對目前的 CNI、NetworkPolicy 是否實際執行、Ingress、StorageClass、cert-manager、helm-controller、OIDC 設定及 apiserver 可修改方式。不能只因 `kubectl get nodes` 成功就通過相容性。

研究 main 要求 K8s >= 1.34／Helm 4，stable 舊文件寫 >= 1.30。部署計畫採選定版本的實物與 AuthenticationConfiguration API 相容性，不取兩者中較寬鬆的一個。無法配置 Identity 所需信任的 managed cluster 先停下，不覆寫原本認證設定。

首次一節點不需建立跨節點 WireGuard mesh 或 Longhorn。多節點另驗證 MTU、延遲、丟包、CNI／路由與儲存拓樸；不能直接把上游的 wg0 換成 tailscale0 就假定成功。三 control-plane、DNS round-robin 與資料高可用是三件不同的事。

**通過條件**：目標確實適合隔離實驗、現有資產不被覆蓋、相容性可說明、管理恢復通道可用。對應 AC-101。

## G2：先設計私網入口與憑證

| 流量 | 本 lab 的預定邊界 |
| --- | --- |
| owner 裝置 → 面板、Identity、測試服務 | 只經批准的私網／tailnet grant，HTTPS 443 |
| Controller／Gateway → K8s API | 只許指定管理身分與節點，常見為 6443；依 distro 核對 |
| 節點 → 節點 | 依 K3s／RKE2／CNI 的實際需求逐項放行，不對所有 tailnet 成員全開 |
| 公共 IPv4／IPv6 → 面板、Identity、K8s API、測試服務 | 拒絕；同時檢查 NodePort／LoadBalancer／hostPort／路由繞過 |
| 下載與必要外連 | 分別列出 GitHub／GHCR、Catalog、DNS／ACME、registry、NTP 等；私網服務不等於 air-gapped |

Tailscale transport 本身需要的連線與應用管理埠分開記錄。禁止 Funnel 與公開 Tunnel。防火牆前後要驗證新管理連線，保留供應商控制台等退路；回退恢復原規則，不直接清空或停用整個防火牆。

使用可控制的網域與 split DNS，把 `zeabur.<domain>`、`identity.<domain>`、需要時的 `*.apps.<domain>` 指到私網入口。這裡的名稱是格式，不是使用者真實網域。瀏覽器、Pod、控制平面各自做解析與連線驗證；MagicDNS／本機 hosts 不會自動替所有 Pod 提供這些名稱。

TLS 選一條並先批准：

- **DNS-01**：有可管理公開網域時，可在服務不公開的情況核發憑證。DNS 憑證只授權所需 zone／動作，私下配置；記錄續期、DNS propagation 與失敗告警。憑證名稱會涉及公開憑證透明度紀錄，網域命名也應可公開。依據：[DNS-01](https://letsencrypt.org/docs/challenge-types/)、[Certificate Transparency](https://letsencrypt.org/docs/ct-logs/)。
- **專用私有 CA**：瀏覽器／OS、面板到 Identity、apiserver 的信任都要處理；不要把其他重要環境的 root CA key 放入 lab。CA key、issuer 申請權與失效／重發有獨立邊界。

上游 [main 私網章節](https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/docs/zh-TW/install/existing-cluster.mdx) 是設計參考：私網 `kube-config` 不加 `--discovery public`，使用內部 discovery 與相應 CA。必須先核對部署當天 Identity CLI／server 的支援，不把新文件直接套到舊 binary。任何認證設定都採合併與可回退修改，保留原本 Zeatend host／network／storage 設定。

**通過條件**：兩個 HTTPS origin 及 apiserver discovery 有完整可達／信任計畫，無須臨時開公開 80/443 或停用 TLS 驗證。實際通過仍待 G5 與 AC-102。

## G3：固定部署版本與審閱安裝副作用

重新讀 [releases](https://github.com/zeabur-oss/zeabur/releases) 與 [SECURITY](https://github.com/zeabur-oss/zeabur/blob/main/SECURITY.md)，選目前受支援 stable，記錄 changelog 與研究基準差異。`upstream.lock.json` 的 `deployment_target` 未選定，不能把它當安裝批准。

按選定版本的 [release 驗證文件](https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/docs/zh-TW/reference/releases.mdx) 核對來源、checksum、簽署者與 repository/tag provenance；再固定 chart OCI digest、各平台 image digest、Identity CLI/server、必要 Zeatend/K8s 版本。metadata digest 不等於已驗實際 bytes；debug/tools 與 Catalog 第三方映像各自處理來源，不聲稱都由 Zeabur 簽章。

在已批准的私人準備環境讀 chart，版本必須明示：

```sh
helm show chart oci://ghcr.io/zeabur-oss/charts/zeabur --version "$ZEABUR_VERSION"
helm show values oci://ghcr.io/zeabur-oss/charts/zeabur --version "$ZEABUR_VERSION"
```

審閱下列 values 與渲染結果，先形成私人 `values` 文件和去敏 diff，**不直接套用**：

| 項目 | 必須決定的內容 |
| --- | --- |
| 域名與 TLS | `global.domain`／`publicUrl`、Identity issuer、三個 clusterIssuer 與 TLS Secret／CA references |
| 初次元件 | cert-manager 已存在或由 `components.install` 建立；後者有暫時 cluster-admin，需檢查撤銷 |
| helm-controller | K3s／RKE2 通常已有，不重複安裝；其他叢集先確認缺少再決定 |
| 權限與 admission | 依實際 chart 列 Role／Binding／webhook／admission，不從文件「無權限」推論 |
| 可選功能 | 初期不啟用 Git build、額外 registry、資料庫 operators 或觀測 stack，除非該步明確需要 |
| 外連選擇 | v0.3.15 有 `telemetry.enabled`、`updateCheck.enabled`、`templateFetch.enabled`；本 lab 建議先關自願遙測，更新檢查與 Catalog 下載分別列目的和批准，不能用一個開關宣稱離線 |
| Credentials | 只引用私人受限 Secret／檔案，不把值寫在 CLI 參數、Helm values、公開 diff 或 CI log |

若新 stable 已有 `allowedPrivateHosts`／`ownAccess` 等新設定，要讀該版 schema 再使用；舊版不存在的欄位不能當成已生效的防線。渲染 chart 可能生成 Secret，整份輸出應留在私人受限檔案，公開只附去敏概要。

**通過條件**：artifact 可核對、版本相容、具體 changes／新增權限／外連／恢復方案可供 owner 批准。未核實的版本先停下。

## G4：按批准步驟建立 K8s 與安裝面板

沒有 K8s 時，分別批准 OS 前置、私網與主機基線、Zeatend 安裝、`plan` 後的 `apply`。不要執行未審閱遠端腳本，不關閉原有管理通道。既有 K8s 跳過 bootstrap。

按照已選 TLS 方式與**匹配版本**的文件，決定 cert-manager／issuer、Identity 與 apiserver 設定的順序。私有 CA 流程可能先安裝 chart、讓 cert-manager 準備憑證，再建立內部 discovery 信任；不要套用公開入口章節的固定順序。

給 owner 審閱的 Helm 安裝形狀如下；這是未執行的範本，實際版本／values 路徑／context 只能來自已批准紀錄：

```sh
helm install zeabur oci://ghcr.io/zeabur-oss/charts/zeabur \
  --version "$ZEABUR_VERSION" \
  --kube-context "$LAB_CONTEXT" \
  --namespace zeabur --create-namespace \
  --values "$PRIVATE_VALUES"
```

**不可讓以上輸出直接進 Agent transcript**：執行端先用 `umask 077` 建立全新且權限受限的安裝輸出檔，將 stdout／stderr 都寫入其中，只回傳 exit code 與私人交接位置。不要 `tee`、`cat` 或讓 agent 工具回傳完整內容。失敗排查由 owner／受控程序提供去除 token 的錯誤摘要。

每步後只核對該步結果；fail 不自動換方案、不提升全域權限、不卸載重裝。`helm install` exit 0 後，元件 Job 仍可能失敗，見 G5。

## G5：就緒、臨時權限與本人登入

在已確認 context 的私人執行端檢查：

```sh
kubectl --context "$LAB_CONTEXT" -n zeabur rollout status deployment/zeabur
kubectl --context "$LAB_CONTEXT" -n zeabur get jobs
kubectl --context "$LAB_CONTEXT" -n zeabur-identity get deployments,pods
kubectl --context "$LAB_CONTEXT" get certificates --all-namespaces
kubectl --context "$LAB_CONTEXT" get clusterrolebinding zeabur-components
```

最後一條在採用 `zeabur-components` bootstrap 並成功撤銷時應回 `NotFound`（resource 名以已渲染 chart 為準）；若一開始就沒有該 Job，記為不適用並附準備路徑。RoleBinding 留下、Job 未完成或憑證不就緒都不算安裝通過。`helm uninstall` 不是預設修復；任何重跑／移除授權先提出具體計畫。

用無 `-k` 的 HTTPS 檢查面板與 Identity，但**不請求 bootstrap URL**。確認瀏覽器／Pod／apiserver 三段信任，並從批准的外部視角檢查 public IPv4／IPv6、NodePort／LoadBalancer／hostPort 不可達。

管理員連結交接：

1. 連結只保存在執行端受限輸出檔，不讀入 Agent context。
2. 告訴 owner 如何在自己的私人終端讀取該檔，由 owner 自己開啟、註冊因子並登入。
3. 只記「已交付／owner 已確認登入」；不記完整 URL、token、帳號或 passkey 資料。連結依上游目前文件一次性、24 小時失效；過期後按選定版本再申請並批准該寫入。
4. owner 確認成功後，另行批准刪除敏感暫存檔；日常角色與 bootstrap admin 分開。

**通過條件**：AC-102、AC-103 的每項都有結果，owner 本人完成管理員建立。暫時無 owner 回應就停在交接，不代開連結。

## G6：執行小型實驗與恢復

按 [experiments](experiments.md) 建立假資料專案，逐組批准後驗證投影、一般角色／撤權、stale plan、admission refusal、部分成功與資料恢復。用不同權限身分取得結果，不能以 admin 畫面代替負例。

備份分開記錄叢集 datastore／恢復 token、Identity／必要設定、PVC／DB、外部物件儲存與憑證。RKE2 快照與單節點 K3s 的儲存方式不同，不能直接複製正在寫入的資料檔就稱為一致備份。依所選版本與儲存後端的官方方法備份，必要恢復材料加密、分權保存。

把備份還原到另一個隔離環境，核對假資料與登入能力，才算 AC-106 通過。單看 Velero「成功」、snapshot 存在或 workload rollback 都不足。

## G7：交接、停止與清理

交接要含版本／digest、批准紀錄、各 AC 結果、仍存在資源／費用、owner 登入確認、敏感材料位置（私人紀錄）、下一步。公開證據只留去敏摘要。

卸載面板、移除 operators／CRD、刪 PVC、刪主機與撤銷憑證是不同操作；先列精確目標與資料保留需求，再逐步批准。部分完成時記清楚哪些副作用已發生。保留未完成項，不以「已裝好」收尾。
