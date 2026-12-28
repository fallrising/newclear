---
project: labs/cydrive-lab
purpose: 固定 CyDrive 的 Web UI、WebDAV 與傳輸失敗行為試用實驗
kind: lab
mainline: complete
usable_tag: none
reviewed: 2026-12-28
source_commit: e7f68a6d78836becb65a779a0b28c1073c8a106f
---

# CyDrive lab 成功契約

## 主線與範圍

[SDD](SDD.md) 定義本輪：固定來源、真本機 HTTP 讀寫與失敗行為觀測，提供 local-only dashboard。
不將缺陷重現或離線服務稱為 Telegram 雲端成功。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定來源，When prepare/check，Then SHA、乾淨工作樹與授權可核對，污染拒跑。 | passed | [實跑紀錄](docs/evidence/README.md)。 |
| AC-02 | Given 合成檔案，When 本機 Web UI／WebDAV 真 HTTP 操作，Then auth、內容、目錄與刪除可核對。 | passed | [實跑紀錄](docs/evidence/README.md)。 |
| AC-03 | Given 傳輸失敗／階層／分塊，When 真方法配 transport fake，Then 留下可重現的缺陷觀測。 | passed | [9項實驗](docs/evidence/report.json)；6項為缺陷重現，非雲端成功。 |
| AC-04 | Given fresh demo scope，When 啟動／結束，Then 原生介面可試且 local-only、無真Telegram憑證／掛載，後端無外部連線。 | passed | [實跑紀錄](docs/evidence/README.md)。 |
| AC-05 | Given 完整 checkout，When 本地／CI／獨立審查與 PR 交付，Then 來源、證據與缺口可核對。 | passed | [PR1358](https://github.com/fallrising/newclear/pull/1358)、[CI與獨立ACCEPT](docs/evidence/README.md)；最終候選按流程正常合併。 |

## 現況與缺口

本機有界實驗已跑完：1個來源guard regression、11個原版測試、9個probe及Chromium介面操作通過。
M1有界實驗完成，4項遠端CI及獨立ACCEPT已具備；最終候選正常合併仍按交付流程執行。
真 Telegram 上下載、重啟還原、速率限制、2GB 以上檔案與 Windows 掛載未驗。
試用所需專用 bot 憑證未提供；不以離線替身代替。

## 啟動與驗證

見 [README](README.md)。Linux Python3.12；`make prepare`、`make check`、`make run`、`make demo`。

## 可用版本

`usable_tag: none`。尚無雲端可用性驗收；本輪不發布或部署。
