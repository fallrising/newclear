---
project: labs/middleware-observatory
purpose: 用可干預與重播的瀏覽器模型理解 Kafka、Redis、MySQL 的因果與故障邊界
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-29
source_commit: 08716fc68fa342ca6cab1fb34300a93022c5007f
---

# 驗收入口

## 主線與範圍

本次主線：共用靜態互動介面＋Kafka／Redis／MySQL 各兩個情境，規則、證據、來源與模型邊界可見。需求見 [SDD](SDD.md)，承接見 [任務板](docs/tasks/BOARD.md)。不含真 daemon 相容性、實機性能、外部服務或部署；其他中間件列為後續候選。

## 驗收條件

| AC | Given / When / Then | 狀態 | 證據 |
| --- | --- | --- | --- |
| AC-01 | Given 本機靜態服務，When 桌面／手機開啟，Then 三模組可操作且頁面不橫向溢出 | passed | 六情境／三尺寸 Chromium；[verification](docs/verification.md) |
| AC-02 | Given Kafka 固定模型，When ISR 改變或 consumer 在 commit 前故障，Then 寫入門檻與重投由狀態決定 | passed | 模型語義測試＋兩情境瀏覽器；[verification](docs/verification.md) |
| AC-03 | Given Redis cache-aside，When DB 更新、失效或 TTL 到期，Then hit／stale／miss 與回填符合規則 | passed | 模型語義測試＋兩情境瀏覽器；[verification](docs/verification.md) |
| AC-04 | Given MySQL 同列交易，When 等待者遇 commit／rollback，Then 鎖與私有修改正確且結果不同 | passed | 模型語義測試＋兩情境瀏覽器；[verification](docs/verification.md) |
| AC-05 | Given 任意操作紀錄，When 單步、回退、重設與重播，Then 相同 action 序列得到相同狀態與原因 | passed | 引擎回放／分支／上限測試＋瀏覽器操作 |
| AC-06 | Given 新 adapter 契約，When 查閱或擴充，Then 模型／視圖分離且來源、假設、省略明確 | passed | 442 組契約探測、官方來源、交叉審查 |
| AC-07 | Given 預定提交，When 執行必要檢查與 CI，Then 測試、索引、審查及 runtime 證據可核對 | passed | 本地與獨立覆核通過；[Draft PR #1364](https://github.com/fallrising/newclear/pull/1364) 四項 CI 通過 |

## 啟動與驗證

Node 24；`npm start` 本機啟動。`npm test`、`npm run check`、`npm run build`、`npm run test:browser` 已本地通過。瀏覽器安裝與執行方式見 [README](README.md)，精確環境與結果見 [verification](docs/verification.md)。

## 現況與缺口

三個 adapter、六情境與共用介面已實作並通過本地驗收；四項 GitHub CI 與獨立覆核通過，後續合併等待 owner。無可用 tag、無部署。模型與瀏覽器通過不代表真產品整合已驗證；其他中間件只是 [ROADMAP](ROADMAP.md) 候選。

## 可用版本

`none`。本次停於 Draft PR；後續等 owner 合併驗收，不提前標 mainline complete。
