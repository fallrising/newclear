# 技術任務板

依[根技術任務合約](../../../../AGENTS.md)與 [SUCCESS](../../SUCCESS.md)追蹤。本板狀態表示交付進度，不代替文件、runtime 或學習驗收。

## T-0001 — teardown 方法抽取與本 lab 技術方案

- 入口：[issue #1374](https://github.com/fallrising/newclear/issues/1374)；owner 直接指示先交付技術方案。
- 認領時間：`2027-01-01T05:05:22Z`。
- 整合基準：`4fa382c721fa88771108cb5a9f396c7d41f341c7`；既有模型比較基準為 `5d7fcfcf3811235a18c562ad4933d43f2d0bcde8`。
- 上游來源：`elvarofficial/teardown@a91262ac1109051e014662d42ecb0b7bc1f113b1`；`2027-01-01` 原碼檢視，非 runtime 實測。
- 範圍：本 lab 文件、必要共享導航與驗收索引。沒有 runtime、部署、抽庫或 usable tag。
- 證據：以 [SUCCESS](../../SUCCESS.md) 的逐項結果及本任務 PR 為準；合併後按根契約由下一個只改任務板的 PR 補結案時間。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001.1 | 固定來源、可信度與既有 lab 重用分析 | AC-01 | in_progress | 2027-01-01T05:05:22Z | | 2027-01-01T05:24:24Z |
| T-0001.2 | ACK gap／冪等的狀態、交易、回放與學習設計 | AC-02 | in_progress | 2027-01-01T05:05:22Z | | 2027-01-01T05:24:24Z |
| T-0001.3 | 正反情境、原子性前提與分層驗證計畫 | AC-03 | in_progress | 2027-01-01T05:05:22Z | | 2027-01-01T05:24:24Z |
| T-0001.4 | 入口、索引、公開邊界、獨立審查與文件 CI | AC-04 | in_progress | 2027-01-01T05:05:22Z | | 2027-01-01T05:24:24Z |
