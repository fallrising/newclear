# Zeabur OSS lab 任務板

## T-0001：內網 VPS 實驗準備與架構研究

- 輸入：owner 於 2026-12-28 直接要求在 newclear lab 沉澱 Zeabur OSS，供後續 VPS 內網實驗與設計借鑑。
- 主導：ChatGPT（本工作分支）；研究分工為架構與安全兩條唯讀工作，主導整合並安排獨立審查。
- 範圍：來源與版本固定、安裝分流、內網部署條件、安全事件與權限事實、驗收計畫、後續自有實作方向、索引與 Draft PR。
- 授權：2026-12-28 初次授權文件、驗證、commit、push 與 Draft PR；owner 於 2027-01-01 明確追加「合併PR」，本輪由原主導承接合併與必要任務板收尾。deploy、release、買主機及建立帳號仍未授權。
- 狀態：M0 文件驗收與獨立審查 PASS，PR #1360 已於 `2027-01-01T04:57:05Z` 合併；T-0001.1–T-0001.5 完成。M1 未開始，runtime AC-101–AC-107 仍 pending，`mainline: incomplete`、`usable_tag: none`。
- 基準：`fallrising/newclear@6a4934d261570ccf52f9047fc4be1837946752d5`。
- 共用交付／治理規範：`fallrising/desk@09aa008a66383c0326f08f9b1cc699e4b07afcf7`，`docs/delivery-and-handoff.md`、`docs/governance-contract.md`；2027-01-01 重新讀取確認。初次 Draft-only 邊界由本輪明確合併授權更新，其他未授權操作維持原邊界。
- 重複查核：GitHub app 搜尋 newclear 的 Zeabur issue／PR 未找到既有工作；labs 根目錄未見此項目。
- 驗收依據：[SDD](../../SDD.md)、[SUCCESS](../../SUCCESS.md)；本地與後續遠端結果見 [M0 證據](../evidence/m0-review.md)。
- 交付：[PR #1360](https://github.com/fallrising/newclear/pull/1360)，原分支 `agent/zeabur-oss-lab-20261228`；認領 commit `26f1061c3dde80f5607164db9d1b81458e2fffaa`，內容 commit `1673bcd385b70a2f18fd49131d240bbbdea57986`，最終審查 head `a68cd81654637bd761d6f8cac66842adcb07197e`，合併 commit `13144e3cef5661cbb6fc8b37ea7d048832eb2718`。
- 合併證據：本輪核對 head 未變、23 個變更檔案範圍未變、無衝突；[Project success contracts](https://github.com/fallrising/newclear/actions/runs/52324152636) 與 [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/52324152594) 均為 success，獨立合併前複核 PASS。以 expected head 正常 merge，app 回讀 PR 為 merged，`main` 指向合併 commit；tree `aa9d3964f7a8c8083676774ba97b042c6be7d6b3` 與已審查候選一致。
- 本輪收尾：依根 AGENTS 的合併後要求，只改本任務板，將 end 填入上述實際合併時間；以分支 `agent/zeabur-oss-lab-closeout-20270101` 另開 PR。收尾 PR 的精確 SHA、檢查與遠端回讀記錄在該 PR 本文，並由 #1360 本文連回。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001.1 | 核對上游版本與三條安裝入口 | AC-01 | done | 2026-12-28T15:02:15Z | 2027-01-01T04:57:05Z | 2027-01-01T04:58:18Z |
| T-0001.2 | 建立逐步批准的內網 runbook 與帳號交接 | AC-02 | done | 2026-12-28T15:02:15Z | 2027-01-01T04:57:05Z | 2027-01-01T04:58:18Z |
| T-0001.3 | 安全事件、權限與可借鑑架構查核 | AC-03 | done | 2026-12-28T15:02:15Z | 2027-01-01T04:57:05Z | 2027-01-01T04:58:18Z |
| T-0001.4 | 制定正負流程、恢復驗收與後續實作路線 | AC-04 | done | 2026-12-28T15:02:15Z | 2027-01-01T04:57:05Z | 2027-01-01T04:58:18Z |
| T-0001.5 | 索引、文件驗證、獨立審查及 Draft PR | AC-05 | done | 2026-12-28T15:02:15Z | 2027-01-01T04:57:05Z | 2027-01-01T04:58:18Z |

## 接手

M0 已完成合併與文件驗收；本板的 2027-01-01 紀錄更新了舊文件中「尚未授權合併／Draft」的歷史交接狀態，不改變其他範圍。接手先讀 main 的本板、PR 結果與根 AGENTS／README／project-success 規範。後續唯一下一步是另行啟動 M1：由 owner 選定私人目標與操作通道，再依 [續接 prompt](../../prompts/continue-vps.md) 唯讀盤點、逐步批准。尚未部署或驗證 runtime，不建立 usable tag。
