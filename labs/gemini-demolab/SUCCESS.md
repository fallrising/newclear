---
project: labs/gemini-demolab
purpose: 固定 Gemini DemoLab 四技能與原碼，提供繁中使用入口及離線來源驗證
kind: lab
mainline: complete
usable_tag: none
reviewed: 2027-01-01
source_commit: 8ff769e35f4b1c5df0fb81eb7f230bd32cced5c5
---

# Gemini DemoLab 成功契約

## 主線與範圍

M1 為 [SDD](SDD.md) 定義的固定來源 skill lab 與使用說明；不是部署服務或生圖成果驗收。
`source_commit` 記錄此 lab 的實作 commit，上游 pin 另見 [upstream.lock.json](upstream.lock.json)。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 完整固定上游，When 核對快照，Then 22 檔 byte、mode 與授權一致且來源可追溯。 | passed | [lock](upstream.lock.json) 與 [逐檔驗證](docs/evidence/README.md)。 |
| AC-02 | Given 新的目標專案，When 跟隨 README，Then 能選技能、讀取或完整複製，理解依賴與更新流程。 | passed | [README](README.md)；12 次實際複製、授權與來源保留、拒覆寫證據見 [evidence](docs/evidence/README.md)。 |
| AC-03 | Given 原始與污染快照，When 跑離線 gates，Then 原始通過、污染失敗；靜態語法與複製不發外部請求。 | passed | [9 個負例／唯讀測試與靜態語法](docs/evidence/README.md)；未呼叫 API。 |
| AC-04 | Given 完整 checkout，When 執行索引、CI、獨立審查與 PR 交付，Then 保存真實結果及未驗事項。 | passed | [PR #1361](https://github.com/fallrising/newclear/pull/1361)；本地 gates、獨立 ACCEPT、實作 commit 四項 CI 與遠端回讀見 [evidence](docs/evidence/README.md)。2027-01-01 依 owner 授權續行整合與合併，最新 head 的 gates 見 PR Checks。 |

## 現況與缺口

M1 原碼與繁中指南已完成，離線 gates、實際複製、根檢查、workflow lint、獨立審查及實作 commit 四項 CI 均通過。
原 2026-12-28 交付停在 Draft PR #1361；owner 於 2027-01-01 明確授權合併，解除該停止點。
`mainline: complete` 表示上述固定來源與離線使用入口的四項 AC 已完成；不表示外部模型或網站 runtime 已驗收。
最新整合 head 的 CI、獨立覆核與 SHA 以 PR 描述及 Checks 為準；實際合併結果與時間記於 [任務板](docs/tasks/BOARD.md)。
真模型載入與輸出品質、API 生圖與計費、Playwright 完整網站驗收均未跑。

## 啟動與驗證

見 [README](README.md)，必要命令為 `make check` 與 repo 根 `python3 scripts/check_indexes.py`。
證據入口：[docs/evidence/README.md](docs/evidence/README.md)。

## 可用版本

`usable_tag: none`。當前授權涵蓋 PR 合併與任務板收尾；尚未核准新的 usable tag，沒有 deploy 或付費呼叫授權。
