# Jev Chat 工作流 Lab 任務板

## T-1365

需求與認領：[issue 1365](https://github.com/fallrising/newclear/issues/1365)。
責任：root 主導，lab implementation worker 實作；共同索引／CI／PR 由 root 整合。
此編號連回 repo issue，不表示另有 desk 卡。預估主動 20–25 分鐘；20 分鐘檢查點非硬停止。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| LAB-1 | 合成 workflow 與 CLI demo | AC-1 | done | 2026-12-29T17:41:11Z | 2027-01-01T05:22:29Z | 2027-01-01T05:23:57Z |
| LAB-2 | revision／會話失效測試 | AC-2 | done | 2026-12-29T17:41:11Z | 2027-01-01T05:22:29Z | 2027-01-01T05:23:57Z |
| LAB-3 | 投影政策與零呼叫驗證 | AC-3 | done | 2026-12-29T17:41:11Z | 2027-01-01T05:22:29Z | 2027-01-01T05:23:57Z |
| LAB-4 | 原碼來源與 context 實驗 | AC-4 | done | 2026-12-29T17:41:11Z | 2027-01-01T05:22:29Z | 2027-01-01T05:23:57Z |
| LAB-5 | 本地 decider adapter／缺口；等 owner 安排模型環境 | AC-5 | in_progress | 2026-12-29T17:41:11Z | — | 2027-01-01T05:23:57Z |
| LAB-6 | 文件、root 整合與審查 | AC-6 | done | 2026-12-29T17:41:11Z | 2027-01-01T05:22:29Z | 2027-01-01T05:23:57Z |

2027-01-01 [PR #1366](https://github.com/fallrising/newclear/pull/1366) 已於 `2027-01-01T05:22:29Z` 合併；本表依根 AGENTS 的合併後規則回填 AC-1–4／6。合併 commit 為 `6435143babced555b471eed5ee51b929fa8256de`。

離線交付已有 20 tests、六項 demo 與必要 CI／獨立審查證據。AC-5 的 adapter 與錯誤邊界已實作，但真模型／CPU／MPS 仍等待 owner 指定環境；保留 in_progress、不填 end，也不將 mainline 改為 complete。精確驗收與未跑項見 [evidence](../evidence.md) 與 [SUCCESS](../../SUCCESS.md)。
