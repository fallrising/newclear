# Zeabur OSS 內網 VPS lab

> 文檔檔位：未分級（[政策](../../docs/portfolio-doc-tiers.md)）。目前是研究與實驗準備；**未部署、未驗證 runtime、沒有可用版本標記**。先讀 [SUCCESS.md](SUCCESS.md)。

這個 lab 保存 Zeabur OSS 的安裝入口、固定版本研究、內網操作手冊與驗收計畫。目標是先在可拋棄的 VPS／VM 理解它如何管理 Kubernetes，再抽取可重用的資源投影、變更計畫、權限和 provider 介面。本 lab 沒有納入上游原始碼，這次沒有建立主機或執行安裝。

## 先看哪裡

| 需求 | 入口 |
| --- | --- |
| 了解範圍、階段與通過條件 | [SDD](SDD.md)、[SUCCESS](SUCCESS.md) |
| 找官方來源、確認 release 與 main 的差異 | [來源與版本](docs/sources.md)、[upstream.lock.json](upstream.lock.json) |
| 日後在 VPS 啟動實驗 | [內網部署 runbook](docs/private-vps-runbook.md) |
| 把任務交給下一個 agent | [續接 prompt](prompts/continue-vps.md) |
| 判斷安全事件與隔離邊界 | [安全研究](docs/security.md) |
| 找值得自己實作的設計 | [架構拆解](docs/architecture.md)、[復用路線](docs/reimplementation.md) |
| 做正向、負向與恢復驗收 | [實驗與驗收](docs/experiments.md) |
| 查本次實際做了什麼 | [任務板](docs/tasks/BOARD.md)、[M0 證據](docs/evidence/m0-review.md) |

## 三個階段

| 階段 | 結果 | 授權／現況 |
| --- | --- | --- |
| M0：研究與準備 | 有來源的筆記、操作分流、內網邊界、驗收與 Draft PR | 本次範圍 |
| M1：隔離 VPS 實驗 | 私網登入、兩個測試專案、版本衝突／拒絕操作、備份還原 | 後續逐步批准；尚未執行 |
| M2：自有實作 | 先做唯讀投影與診斷，再做提案／執行介面 | 研究方向；尚未授權開發 |

## 這次最重要的判讀

Zeabur 的價值在於將 Kubernetes 物件組成使用者看得懂的專案／服務，以及將變更拆成可預覽的計畫與受權限控制的執行。它不是不用維護 Kubernetes 的方式；資料、控制器、憑證與備份仍需要管理。[架構依據](docs/architecture.md)

2026 年 8 月、10 月的官方入侵報告針對商業 Zeabur 平台；本 lab 不把它們寫成目前 OSS 版本已確認遭同一漏洞入侵的證據。內網部署可以縮小公開入口，但無法取代 RBAC、憑證治理及工作負載隔離。[安全依據](docs/security.md)

研究時最新穩定版是 `v0.3.15`，依賴 Identity `0.3.16`；研究 `main` 已有不同設定與能力，甚至 chart 版本字串仍相同。`upstream.lock.json` 固定的是**研究證據**，`deployment_target` 刻意留空；部署當天要重查最新穩定版、依賴與修補狀態，重新批准具體安裝計畫。[版本差異](docs/sources.md)

## 操作原則

- 正式主機資訊、kubeconfig、管理員設定連結、DNS／雲端憑證只留在私人執行環境；公開 repo 用代號與合成資料。
- 透過已批准的 Controller／MCP Gateway 或由使用者執行；每次主機、叢集、DNS、TLS、網路或付費資源改動，先提出指令、影響、回退與驗收，等使用者同意。
- 管理員連結只由使用者讀取與開啟；Agent 不開啟、不預抓、不寫進 PR。
- M1 建議先用一個隔離節點、現成映像檔與假資料建立基線；Git build、多節點與 HA 分別追加實驗，不能由面板可登入推論完成。

## 文件驗證

從完整 monorepo 根目錄將新檔加入 Git index 後執行：

```sh
python3 scripts/check_indexes.py
git diff --cached --check
```

這些檢查只驗證文件契約和導航。沒有安裝器、常駐服務或自動部署工作；VPS runtime 的結果見 SUCCESS，不能用文件 CI 代替。

## 來源與授權

上游：[zeabur-oss/zeabur](https://github.com/zeabur-oss/zeabur)，Apache-2.0。這裡是原創研究與實驗規劃，未 vendor 上游原始碼；後續若直接重用程式碼或素材，須核對各專案授權、保留要求的聲明並標示修改，見[復用路線](docs/reimplementation.md)。
