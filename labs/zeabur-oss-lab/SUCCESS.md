---
project: labs/zeabur-oss-lab
purpose: 固定 Zeabur OSS 來源並規劃可批准的內網 VPS 實驗與架構復用
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-28
source_commit: 6a4934d261570ccf52f9047fc4be1837946752d5
---

# Zeabur OSS lab 成功契約

## 主線與範圍

主線是 [SDD](SDD.md) 的 M1：在隔離 VPS／VM 以私網 DNS／TLS／OIDC 運行 Zeabur OSS，驗證工作負載、權限、變更失敗與資料恢復。本次只完成 M0 研究準備與 Draft PR；不部署、購買、建立帳號、合併或發布。M2 自有平台實作仍為提案。

`source_commit` 是閱讀的 newclear 基準；上游 release／main／website 各自固定於 [lock](upstream.lock.json)，不拿一個 SHA 代替所有 artifacts。M0 完成不代表主線完成。

## 驗收條件

| AC ID | Given／When／Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 指定上游，When 核對入口，Then 版本與來源可追查且未驗項明示。 | passed | [來源](docs/sources.md)、[lock](upstream.lock.json)；固定三組來源，獨立查核通過。 |
| AC-02 | Given 未選定目標，When 閱讀 runbook，Then 分流、批准與帳號交接明確。 | passed | [runbook](docs/private-vps-runbook.md)、[續接](prompts/continue-vps.md)；獨立內容審查通過。 |
| AC-03 | Given 官方事件與實物，When 讀筆記，Then 安全／架構事實和推論分開。 | passed | [安全](docs/security.md)、[架構](docs/architecture.md)；權杖措辭已修正並回讀確認。 |
| AC-04 | Given 後續實驗，When 用驗收表，Then 正負流程、恢復與復用路線具體。 | passed | [實驗](docs/experiments.md) 18 個場景與[復用提案](docs/reimplementation.md)已審查，尚未執行。 |
| AC-05 | Given 完整文件候選，When 檢查與審查，Then 有真實 Draft PR、CI 與回讀證據。 | passed | [M0 證據](docs/evidence/m0-review.md)記錄本地檢查、獨立審查及內容 commit 的兩項 CI；[Draft PR #1360](https://github.com/fallrising/newclear/pull/1360)提供最新 head 與收尾回讀結果。 |
| AC-101 | Given 已批准目標，When 前置檢查，Then 環境／版本／恢復條件通過。 | pending | 未選定主機；沒有執行實機 preflight。 |
| AC-102 | Given 私網管理面，When 登入與外部檢查，Then DNS／TLS／OIDC 和公開拒絕均成立。 | pending | 未安裝；沒有實測網路與登入證據。 |
| AC-103 | Given 核准安裝，When 元件完成，Then 就緒、臨時授權撤銷且由 owner 建立管理員。 | pending | 未執行 Helm／bootstrap，沒有帳號或管理員連結。 |
| AC-104 | Given 不同角色與兩專案，When allow／deny／撤權，Then 權限與網路隔離符合預期。 | pending | 未有測試專案、一般角色或網路結果。 |
| AC-105 | Given reviewed plan，When 正常、競態或失敗，Then 結果與副作用可回讀。 | pending | 未做真實修改、admission／衝突測試。 |
| AC-106 | Given 假資料與備份，When rollback／restore，Then 資料核對且責任可區分。 | pending | 未備份、未還原，不宣稱可恢復。 |
| AC-107 | Given 完整實驗，When 交接與清理，Then 無越權刪除或費用且可重入。 | pending | M1 尚未開始。 |

AC 的完整 Given／When／Then 以 SDD 同編號為準；此表提供入口與現況，不改動驗收含義。

## 啟動與驗證

現在沒有 lab runtime 可啟動。閱讀 [README](README.md) 與 [runbook](docs/private-vps-runbook.md)；未來先給下一個 agent [續接 prompt](prompts/continue-vps.md)，由唯讀盤點開始。任何真實環境改動仍需逐步批准。

文件驗證從完整 monorepo 根目錄執行 `python3 scripts/check_indexes.py` 與 `git diff --cached --check`。來源、版本、獨立審查與 CI 記錄在 [M0 證據](docs/evidence/m0-review.md)，它們不替代 M1。

## 現況與缺口

M0 文件驗收完成，交付為 Draft PR；尚未取得合併授權。任務板依 repo 規範在合併前維持 `in_progress`，不把 M0 文件通過當成 M1 主線完成。

缺部署目標、部署當日版本與供應鏈驗證、相容性實測、完整私網登入、最小權限／隔離、rollback／restore、清理與 owner 驗收。

## 可用版本

`mainline: incomplete`、`usable_tag: none`。沒有 production／HA／多租戶安全或效能保證；必要 CI、獨立審查及真實主線驗收完成前不建立 usable tag。
