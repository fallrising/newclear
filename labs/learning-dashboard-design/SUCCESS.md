---
project: labs/learning-dashboard-design
purpose: 用三款學習儀表板示範可複用的規格描述、時間視覺化與驗收方法
kind: lab
mainline: complete
usable_tag: none
reviewed: 2027-01-01
source_commit: 99dc7687afb8044ef201f8abdb12a2d8a587ec51
---

# Learning Dashboard Design 成功契約

## 主線與範圍

將 owner 提供的八項設計規格與既有三款 demo 沉澱為可執行的 lab；包含規格描述文件、知識樹、驗收對照及可重現的離線匯出。
本輪不新增學習帳號、後端持久化、真實個人資料、新部署、release 或 usable tag。入口規格見 [SDD](SDD.md)。

## 驗收條件

| AC ID | Given / When / Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given repo checkout，When 依 README 啟動與匯出，Then 今日工作台、目標航線、累積花園可共用合成資料執行，單檔 HTML 可保存。 | passed | build／check／export 通過；實際瀏覽器三視圖與匯出版切換通過，見[證據](docs/evidence/README.md)。 |
| AC-02 | Given 儀表板需求，When 依規格描述文件與模板填寫，Then 八項設計規格都有資料、元件、狀態與可觀察驗收。 | passed | [設計規格](docs/design-spec.md) 的 R01–R08、資料／狀態表及[描述指南](docs/spec-writing-guide.md) 已經獨立審查。 |
| AC-03 | Given 需理解設計理由，When 從知識樹導航，Then 可從使用問題找到視覺原則、時間隱喻、程式入口及驗收。 | passed | [知識樹](docs/knowledge-tree.md) 的三層導航與程式／驗收對照已檢查，Markdown 相對連結可解析。 |
| AC-04 | Given 三視圖與各種篩選，When 執行必要檢查，Then 資料一致、每卡一主角、HTTP／匯出／可選期限正確，視覺與語義證據明確標示範圍。 | passed | 24 組 render、13 卡主角結構、HTTP／TTL／匯出與 320／390 px 瀏覽器檢查通過；視覺觀察獨立記錄，見[證據](docs/evidence/README.md)。 |
| AC-05 | Given 完整 checkout，When 整合索引、獨立審查、CI 與 PR，Then 正常合併並回讀遠端，依規則補結案任務板。 | passed | [實作 PR #1382](https://github.com/fallrising/newclear/pull/1382) 與 [BOARD-only PR #1384](https://github.com/fallrising/newclear/pull/1384) 均正常合併、CI 成功並回讀；SHA／時間／獨立審查見[證據](docs/evidence/README.md)。 |

## 現況與缺口

原定 AC-01～05 已完成。三款 demo、文件、知識樹、本地與瀏覽器驗收、獨立審查、遠端 CI、正常合併及任務板結案均有證據；本頁在兩個 PR 都合併回讀後才回填完成狀態。

主線仍是合成資料的設計 lab，不含帳號、持久化、正式資料來源或生產部署。後續功能另立里程碑；既有任務與合併時間保留在 [任務板](docs/tasks/BOARD.md)。

## 啟動與驗證

見 [README](README.md) 與 [驗證紀錄](docs/evidence/README.md)。使用 Node 24、原生 HTML/CSS/JavaScript，沒有第三方執行依賴。

## 可用版本

`usable_tag: none`；本輪授權為 lab 交付與 PR 合併，沒有新 tag 或部署授權。
