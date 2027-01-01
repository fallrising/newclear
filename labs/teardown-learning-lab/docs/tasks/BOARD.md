# 技術任務板

依[根技術任務合約](../../../../AGENTS.md)與 [SUCCESS](../../SUCCESS.md)追蹤。本板狀態表示交付進度，不代替文件、runtime 或學習驗收。

## T-0001 — teardown 方法抽取與本 lab 技術方案

- 入口：[issue #1374](https://github.com/fallrising/newclear/issues/1374)；owner 直接指示先交付技術方案。
- 認領時間：`2027-01-01T05:05:22Z`。
- 整合基準：`4fa382c721fa88771108cb5a9f396c7d41f341c7`；既有模型比較基準為 `5d7fcfcf3811235a18c562ad4933d43f2d0bcde8`。
- 上游來源：`elvarofficial/teardown@a91262ac1109051e014662d42ecb0b7bc1f113b1`；`2027-01-01` 原碼檢視，非 runtime 實測。
- 範圍：本 lab 文件、必要共享導航與驗收索引。沒有 runtime、部署、抽庫或 usable tag。
- 文件交付：[PR #1378](https://github.com/fallrising/newclear/pull/1378) 已於 `2027-01-01T05:25:19Z` squash merge，提交 `05f6c30754f43ce3602622b41c74cdf4ac64bd8f`。
- 驗證：[Project success contracts](https://github.com/fallrising/newclear/actions/runs/53094186106) 與 [llms.txt CI](https://github.com/fallrising/newclear/actions/runs/53094185955) 在最終 head `16a9fd51d90983b32617166644b78eada5d1ec39` 均 success；獨立來源、規格及索引審查通過。
- 回讀：合併後本 lab subtree `e073fc01e835400ec4b44dc238aa11f9200d2ded` 與已驗候選相同；共用索引另保留同時合併的元件。AC-01～04 文件工作完成；AC-05～09 的 runtime／真人主線仍 pending，`mainline: incomplete`、`usable_tag: none`。
- 結案：依根契約以本次僅修改任務板的 PR 記錄 done 與實際合併時間，不另建立遞迴結案任務。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001.1 | 固定來源、可信度與既有 lab 重用分析 | AC-01 | done | 2027-01-01T05:05:22Z | 2027-01-01T05:25:19Z | 2027-01-01T05:26:39Z |
| T-0001.2 | ACK gap／冪等的狀態、交易、回放與學習設計 | AC-02 | done | 2027-01-01T05:05:22Z | 2027-01-01T05:25:19Z | 2027-01-01T05:26:39Z |
| T-0001.3 | 正反情境、原子性前提與分層驗證計畫 | AC-03 | done | 2027-01-01T05:05:22Z | 2027-01-01T05:25:19Z | 2027-01-01T05:26:39Z |
| T-0001.4 | 入口、索引、公開邊界、獨立審查與文件 CI | AC-04 | done | 2027-01-01T05:05:22Z | 2027-01-01T05:25:19Z | 2027-01-01T05:26:39Z |
