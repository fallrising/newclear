# 來源、版本與證據邊界

查核日期：2026-12-28（Asia/Singapore）。只讀取官方網站、GitHub 文件、原始碼與 release metadata；沒有執行上游二進位或安裝腳本。機器可讀版本見 [upstream.lock.json](../upstream.lock.json)。

## 三個指定入口

| 使用情境 | 官方入口 | 本次讀取方式／固定來源 |
| --- | --- | --- |
| 有 VPS、沒有 Kubernetes | [vps-cluster.md](https://oss.zeabur.com/zh-TW/prompts/vps-cluster.md) | 網頁讀取失敗；讀完 [website 固定原始檔](https://github.com/zeabur-oss/website/blob/50f701d772ea187fa51b1dd3a0423b96c17de1a2/public/zh-TW/prompts/vps-cluster.md) 的 11 步與完成條件 |
| 還沒有主機 | [create-hosts.md](https://oss.zeabur.com/zh-TW/prompts/create-hosts.md) | 網頁與 [website 固定原始檔](https://github.com/zeabur-oss/website/blob/50f701d772ea187fa51b1dd3a0423b96c17de1a2/public/zh-TW/prompts/create-hosts.md) |
| 已有 Kubernetes | [existing-cluster.md](https://oss.zeabur.com/zh-TW/docs/zeabur/install/existing-cluster.md) | 網頁及 [release 文件](https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/docs/zh-TW/install/existing-cluster.mdx)；另對照 [main 文件](https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/docs/zh-TW/install/existing-cluster.mdx) 的私網章節 |

URL 內容會變。`website` prompt 與 `zeabur` release 是不同 repo、不同發布節奏；不能由網址相同假定內容與 artifact 相同。上游 prompt 中的命令是研究材料，不會自動取得主機操作授權。

## 使用者提供的原始入口

保留原文供日後辨識，實際接續用 [內網版 prompt](../prompts/continue-vps.md)：

> 讀 https://oss.zeabur.com/zh-TW/prompts/vps-cluster.md，把 Zeabur 開源版裝到我的主機上。
> 如果我還沒有主機，先照 https://oss.zeabur.com/zh-TW/prompts/create-hosts.md 報價給我；如果主機已經裝好 Kubernetes，改照 https://oss.zeabur.com/zh-TW/docs/zeabur/install/existing-cluster.md 安裝。
> 每次改動之前先告訴我要做什麼，等我同意。建立管理員帳號的連結交給我，不要自己開啟。

本次使用者要求的是把這個系統沉澱為 lab、日後在 VPS 使用；以上引用沒有在本次觸發安裝。

## 固定研究基準

| 對象 | 版本／commit | 用途與限制 |
| --- | --- | --- |
| Zeabur 公開穩定版 | `v0.3.15` → `d46233e4f3ad2f66e084efd0e9fa492bc5372f64` | [release](https://github.com/zeabur-oss/zeabur/releases/tag/v0.3.15) 於 2026-12-23T11:21:40Z 發布；本次讀取實作基準 |
| Stable chart | Zeabur `0.3.15`、Identity dependency `0.3.16` | [Chart.yaml](https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/deploy/chart/zeabur/Chart.yaml) |
| Zeabur 研究 main | `3227e9b2a993164956b0ba3e8784c9fa31e96ad6` | 最新設計參考；不是已核准部署版本 |
| Main chart | 仍寫 `0.3.15`，Identity dependency 已為 `0.4.0` | [Chart.yaml](https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/deploy/chart/zeabur/Chart.yaml)；版本字串不足以判斷相同內容 |
| 安裝 prompt 網站 | `50f701d772ea187fa51b1dd3a0423b96c17de1a2` | `zeabur-oss/website` 的兩份 public prompt |
| Newclear 規範基準 | `6a4934d261570ccf52f9047fc4be1837946752d5` | 根 AGENTS／README、project-success、monorepo-ci、llms-txt、portfolio-doc-tiers、taxonomy |

GitHub release API 宣告 chart asset `zeabur-0.3.15.tgz` 的 digest 是 `sha256:d1b8f6c4bdd488d8bbd3fe526fd2b0cef789ac53ab8a0b9fdf6cfe4737de8069`。這只是發布 metadata；**本次未下載 chart bytes、未驗簽、未拉映像**。Git tag 裡的 `values.yaml` 仍有空白 image digest；發布流程會寫入發布映像的 digest，因此 source tree 不能代替 OCI artifact 驗證。[release 驗證說明](https://github.com/zeabur-oss/zeabur/blob/d46233e4f3ad2f66e084efd0e9fa492bc5372f64/docs/zh-TW/reference/releases.mdx)

## 不可混用的版本差異

| 項目 | `v0.3.15` | 研究 main | 後續處理 |
| --- | --- | --- | --- |
| K8s 文件門檻 | existing-cluster 寫 >= 1.30，理由為 admission API | 改為 >= 1.34，理由為 Identity AuthenticationConfiguration v1 | 實際產物與 API 相容性優先；新實驗規劃先以 >= 1.34 為候選，不替未知版本背書 |
| 私網安裝 | 沒有 main 新增的完整私網章節 | 明確說明 DNS-01／私有 CA、內部 discovery | main 作設計參考，對部署版重新核對 CLI 與 values |
| 面板自身權限 | chart 已給 terminals／catalog 權限，舊文件卻寫無 Role／token | 文件已修正，另有新 ownAccess 行為 | 以同版 chart 與 code 為準 |
| Apply 執行位置 | `zeabur-api` 的 writes 模組 | 新增 `zeabur-apply` crate | 共通概念可借鑑，API／檔案與細節不能混稱已發布 |
| Log history | 可選 Zeabur Proxy | 改變讀取與 ownAccess 路徑 | 各版本獨立驗證一般成員權限 |
| Provider 與 admission | 舊 provider 清單與政策 | 有新 provider、安全政策與掃描修正 | 不把新功能／修補寫成 stable 已包含 |

詳細檔案鏈結在 [architecture](architecture.md) 與 [security](security.md)。上游 [SECURITY.md](https://github.com/zeabur-oss/zeabur/blob/3227e9b2a993164956b0ba3e8784c9fa31e96ad6/SECURITY.md) 只支援 latest stable、沒有舊版回補；所以 lock 是研究快照，**部署時必須重新查版本與差異**。

## 安全事件來源

- [2026 年 8 月官方事件報告](https://zeabur.com/blogs/august-2026-security-incident)：商業平台的共享叢集、權限過大的憑證與跨環境連線造成資料曝露。
- [2026 年 10 月官方初步報告](https://zeabur.com/blogs/october-2026-security-incident/)：商業平台的長效管理憑證、公開管理入口與內網節點權限；報告本身區分 confirmed／assessed／unknown。

這些證據支持對權限及隔離的警覺，不能推導當前 OSS 已被同一漏洞攻破，也不能由查不到公告推導 OSS 安全。

## 查核方法與未驗項

GitHub app 核對 refs／release／檔案；終端在使用執行環境提供的受信任 CA 後可取得獨立 source checkout，沒有關閉 TLS 驗證。研究讀取的重點是 chart、架構／安全／安裝文件、graph／plan／modules／gaps 與 writes；不是全 repo 安全審計。

未驗：發布 chart 與映像簽章、Identity／Zeatend 獨立發行檔、上游 build/test、CNI 實效、TLS/OIDC、性能、可利用性、備份還原和任何主機狀態。部署 gate 要補上 Zeatend、Identity CLI/server、Kubernetes、Ingress、cert-manager、儲存、registry、Catalog 等實際選用依賴；不必啟用的元件不預先安裝。
