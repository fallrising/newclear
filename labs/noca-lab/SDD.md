# NOCA 與 Codex computer-use lab

## 目標與範圍

Owner 直接指示：在 newclear 建立 lab、寫技術文檔、做實驗並經 PR 合併。
本輪固定 NVIDIA/NOCA `3e901c089916543881f0ca2b10014e2e4ef0be1e`，
研究其對 Codex 的作用，並執行真 `noca-agent` Lite CLI 的本機協定實驗。

## M1 驗收設計

| AC | Given / When / Then |
| --- | --- |
| AC-01 | Given 固定上游來源，When prepare/check，Then 使用完整 commit、locked dependencies，記錄授權與來源。 |
| AC-02 | Given 無模型設定的真 Lite CLI 和合成 loopback HTTPS controller，When 發送有效請求，Then 收到可核對回覆並保存 SQLite request 記錄。 |
| AC-03 | Given session 衝突、非法路徑、服務端錯誤與 TLS 不可信條件，When 呼叫真 CLI，Then 核對實際退出碼、錯誤與拒絕邊界，區分 HTTP error data 與 CLI error。 |
| AC-04 | Given 合成請求與私有暫存目錄，When 結束及重跑實驗，Then 驗證持久狀態、敏感欄位遮罩與清理，公開報告不含真憑證或環境識別。 |
| AC-05 | Given 技術文檔與完整 checkout，When 本機檢查、獨立審查與 CI，Then 索引可達、流程可重現，經 PR 正常合併並回讀。 |

## 實作邊界

- 真實被測程式是固定上游的 `noca_agent.cli`／Lite／HTTP client／SQLite store，不能在 lab 重寫它的邏輯。
- Controller 是合成替身，只提供明確預定回覆，不執行 shell、不控制桌面、不打開瀏覽器。
- 準備階段可下載公開來源與 locked Python dependencies；實驗階段只連本機 controller。
- 不提供 provider key、不呼叫模型，不啟動 OpenShell／Docker／VM，不改系統 trust store。
- Codex harness、真 controller、視覺定位、GUI 成功率、OS 隔離均為後續 runtime 驗證，不屬於本輪通過宣告。

## 交付

技術分析、可重現入口、精簡實跑報告、SUCCESS、任務板、根索引與 path-scoped CI。
不部署、不發布、不建立 usable tag。先記錄 AC 與缺口，再實作與補證據。
