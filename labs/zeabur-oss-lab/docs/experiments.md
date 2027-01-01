# M1 實驗與驗收計畫

所有場景目前 **not run**。目標是隔離、可拋棄、只放合成資料的 VPS／VM；執行前依 [runbook](private-vps-runbook.md) 取得各步批准。測試在自己控制的測試資源進行，不對上游或其他環境做滲透測試。

## 實驗矩陣

| 編號／AC | 場景 | 預期觀測 | 失敗判定與下一步 |
| --- | --- | --- | --- |
| E01／101 | 核對 OS／K8s／CNI／artifact、管理退路 | 版本／digest／簽署來源與相容性吻合，目標沒有待保留工作被覆蓋 | 缺版本或退路就停止；重新出計畫 |
| E02／102 | 私網瀏覽器、Pod、apiserver 的 DNS／TLS／OIDC | 兩 origin 與 discovery 在對應環境可達，TLS 驗證正常，owner 登入成功 | 分層區分 DNS、CA、issuer、audience、RBAC；不用開公開埠修復 |
| E03／102 | 從批准的 tailnet 外部視角檢查入口 | IPv4／IPv6 的面板、Identity、K8s API、服務、NodePort／LoadBalancer／hostPort 都符合拒絕清單 | 任一繞過就未通過；回讀實際 firewall／Service／route，提出修正 |
| E04／103 | 元件安裝完成與 bootstrap 收尾 | Job Complete、憑證 Ready、Identity／面板健康、臨時 binding 撤銷 | Helm exit 0 但 Job 失敗仍失敗；保留去敏錯誤與未撤權項 |
| E05／103 | owner 手動建立管理員 | Agent 未讀或開連結；owner 確認登入，建立材料不入 log／repo | link 過期或無回應停在交接；另批准重新建立 |
| E06／104 | 一般 Viewer 讀取專案 | 可讀允許的 workload 狀態；依版本的 viewer 規則拒絕 Secrets、logs、exec 與寫入 | 若聚合角色額外放寬，需查明並重訂／批准最小政策後重測 |
| E07／104 | Developer 在專案 A 修改，嘗試專案 B | A 的批准操作成功；B 的受限讀寫被拒絕，不能建立更高權限 binding | 只看到部分 cluster metadata 不等於越權；依角色允許表逐項核對 |
| E08／104 | 撤銷角色後重讀／重送 | 新請求與操作反映撤權，不因另一人的快取或既有 UI 顯示而成功 | 記錄生效延遲／session 行為，不能以登出 UI 代替 API 檢查 |
| E09／104 | A/B 兩專案網路 allow／deny | 同專案允許與跨專案拒絕依核准 policy 生效；另測必要 DNS／控制面外連 | 宣告 NetworkPolicy 不代表 CNI 執行；egress 與公開路由另外核對 |
| E10／105 | kubectl 修改非機密欄位，再讀 UI | UI 反映 K8s 新值且可找到來源物件 | 權限不足／stale snapshot 要顯示 unknown，不誤報不存在 |
| E11／105 | 預覽正常 scale／設定變更再套用 | reviewed writes 與實際寫入一致，read-back 與 readiness 符合預期 | 保存 operation 摘要與讀回，不以 HTTP 200 當完整結果 |
| E12／105 | 預覽後由第二個 client 改同一物件 | stale plan 被拒絕，第二個變更不被覆蓋；重讀後產生新 plan | 不自動 force／重試舊 plan |
| E13／105 | 同批修改有一項被 admission 拒絕 | dry-run／分組拒絕與 applied 清單可辨識；核對是否已有前組寫入 | 無跨物件 transaction 假設；回讀後提補償計畫 |
| E14／105 | 測試環境可控的回應遺失／部分成功 | outcome-unknown 與 confirmed writes 分開，讀回能決定重試邊界 | 先設計有界故障注入並批准；無法可靠製造就標 skipped，不編造結果 |
| E15／105 | Helm／GitOps 管理的測試 workload | 一般 UI 編輯被導回 authoritative source；restart 與 takeover 另列 | 不宣稱所有底層 write primitive 永不 force；按實際路徑核對 |
| E16／106 | 更新 image 與 ConfigMap，然後 workload rollback | Pod template 回舊版，ConfigMap／Secret／PVC／DB 維持其現值 | 應觀察到這個差異；不能把未還原資料說成 rollback bug 或全量恢復 |
| E17／106 | 將假資料備份還原到獨立環境 | 物件、記錄數／檔案摘要／應用查詢一致，Identity／恢復材料按計畫可用 | 有備份無 restore 證據即 pending；測得 RPO/RTO 才能記數字 |
| E18／107 | 只移除面板或結束 lab 的批准演練 | 符合預先列出的保留／刪除清單；其他 workloads、operators、CRD、PVC 不誤刪 | 發現依賴就停止並修改計畫，不一律 uninstall namespace |

角色基準：[v0.3.15 member roles](https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/files/member-roles.yaml)。升級後需核對實際聚合角色；同版 Proxy 等可選功能也可能增加權限。開啟 node/server terminal 等同主機 root，不作為「一般 Developer」測試的一部分。

## 兩條完整使用流程

### 正向：部署一個假資料 Web 服務

owner 批准新增 A 專案與固定 digest 的非 root 映像 → 登入的 Developer 產生 plan → owner 檢查 writes／私網域名／資料位置 → 批准 apply → 驗證 Deployment Ready、私網 HTTPS 回應、UI 顯示來源 → 從外部確認不可達 → 留下去敏收據。此流程在 E02、E03、E07、E10、E11 都通過後才算完成。

### 負向：預覽後發生競態，重新規劃再恢復

先預覽 `replicas=2` → 另一個批准的測試 client 改成 `replicas=3` → 舊 plan 套用被拒絕 → 讀回確認仍是 3 → 顯示衝突並重新規劃。若另一次多物件操作已部分寫入，列出 applied／unknown，回讀後決定補償；不要宣稱先前寫入自動撤銷。這條流程檢驗 E12–E14。

資料恢復另做 E16–E17：回滾 image 不會抹掉剛寫入的 DB 記錄，也不會還原 Secret；必須用明確 backup set 到另一環境驗證還原。這是資料生命週期的驗收，不是單純按 rollback。

## 證據格式

每個實驗記錄：AC／E 編號、時間、精確版本與 artifact、執行端角色、已批准的範圍、去敏指令摘要、預期／觀測結果、confirmed writes／unknown、讀回、pass／fail／skipped 原因、下一步。

實際端點、帳號、tokens、kubeconfig、未去敏 logs、CA 私鑰與管理員連結只在私人紀錄；公開附件只用合成資料。local 文件檢查、GitHub CI、獨立審查、runtime 與 owner 登入確認分開記。任何 skipped 不算通過，文件與 mock 不能替代真環境。
