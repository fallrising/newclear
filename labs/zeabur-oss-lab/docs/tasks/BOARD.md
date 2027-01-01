# Zeabur OSS lab 任務板

## T-0001：內網 VPS 實驗準備與架構研究

- 輸入：owner 於 2026-12-28 直接要求在 newclear lab 沉澱 Zeabur OSS，供後續 VPS 內網實驗與設計借鑑。
- 主導：ChatGPT（本工作分支）；研究分工為架構與安全兩條唯讀工作，主導整合並安排獨立審查。
- 範圍：來源與版本固定、安裝分流、內網部署條件、安全事件與權限事實、驗收計畫、後續自有實作方向、索引與 Draft PR。
- 授權：本次可寫文件、驗證、commit、push、開 Draft PR；不 merge、deploy、買主機或建立帳號。
- 狀態：M0 文件驗收通過，獨立審查 PASS；Draft PR #1360 已建立，內容 commit 的兩項 CI 通過。合併未獲授權，任務依規範維持 `in_progress`；M1 未開始。
- 基準：`fallrising/newclear@6a4934d261570ccf52f9047fc4be1837946752d5`。
- 共用交付／治理規範：`fallrising/desk@09aa008a66383c0326f08f9b1cc699e4b07afcf7`，`docs/delivery-and-handoff.md`、`docs/governance-contract.md`。當次 Draft-only 指示優先。
- 重複查核：GitHub app 搜尋 newclear 的 Zeabur issue／PR 未找到既有工作；labs 根目錄未見此項目。
- 驗收依據：[SDD](../../SDD.md)、[SUCCESS](../../SUCCESS.md)；本地與後續遠端結果見 [M0 證據](../evidence/m0-review.md)。
- 交付：[Draft PR #1360](https://github.com/fallrising/newclear/pull/1360)，分支 `agent/zeabur-oss-lab-20261228`；認領 commit `26f1061c3dde80f5607164db9d1b81458e2fffaa`，內容 commit `1673bcd385b70a2f18fd49131d240bbbdea57986`。收尾 commit 的精確 SHA、最新 CI 與遠端回讀記錄在 PR 本文，避免提交內自我引用 SHA。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001.1 | 核對上游版本與三條安裝入口 | AC-01 | in_progress | 2026-12-28T15:02:15Z | — | 2026-12-28T15:16:17Z |
| T-0001.2 | 建立逐步批准的內網 runbook 與帳號交接 | AC-02 | in_progress | 2026-12-28T15:02:15Z | — | 2026-12-28T15:16:17Z |
| T-0001.3 | 安全事件、權限與可借鑑架構查核 | AC-03 | in_progress | 2026-12-28T15:02:15Z | — | 2026-12-28T15:16:17Z |
| T-0001.4 | 制定正負流程、恢復驗收與後續實作路線 | AC-04 | in_progress | 2026-12-28T15:02:15Z | — | 2026-12-28T15:16:17Z |
| T-0001.5 | 索引、文件驗證、獨立審查及 Draft PR | AC-05 | in_progress | 2026-12-28T15:02:15Z | — | 2026-12-28T15:16:17Z |

## 接手

先核對工作分支 head、PR 的最新 CI／回讀結果與此板，再讀根 AGENTS／README／project-success 規範。M0 唯一下一步為由 owner 審閱 Draft PR 並決定是否授權合併；未授權時不得自行合併或建立 usable tag。M1 是另一次工作，仍需選定私人目標並逐步批准，部署尚未授權。
