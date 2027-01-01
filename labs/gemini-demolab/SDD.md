# Gemini DemoLab lab 設計

## 目標與範圍

保留 `google-gemini/demolab` 的完整固定快照，讓下一次開發可以直接讀取或複製指定 skill。
範圍包含四技能、其 scripts/references、plugin metadata、授權、繁中說明、離線來源核對及更新流程。
成功條件見 [SUCCESS](SUCCESS.md)；工作位置見 [任務板](docs/tasks/BOARD.md)。

## 目錄與邊界

- `vendor/demolab/`：上游 22 個原始檔案，逐 byte 保留；不安裝為 newclear 的全域或根目錄技能。
- `upstream.lock.json`：來源完整 SHA、Git tree 與每檔 size、Git blob SHA、SHA256、mode。
- `scripts/verify_snapshot.py`：Python 標準函式庫唯讀檢查；任何缺檔、加檔、內容差異或 symlink 都失敗。
- `README.md`：使用入口、依賴、四種 prompt、宿主安裝與驗收限制。
- `UPSTREAM.md`：授權、固定版本、升級與差異審查流程。

主要使用流程是驗證快照、讀技能、將單一技能完整複製到目標專案；複製時一起帶 Apache-2.0 LICENSE。
資料與實作依賴方向為 lab 包裝 → 原樣上游；原樣上游不引用 lab，也不修改 monorepo 其他技能。

## 驗證計畫

1. 完整檔案集合與逐檔 hash、四份 SKILL frontmatter、授權及 plugin 相對路徑核對。
2. 真正呼叫驗證器，確認改字、漏檔、加檔與 symlink 負例會失敗。
3. 在暫存專案執行 README 的本地複製流程，核對 scripts/references 與授權完整保留，重複複製拒絕覆寫。
4. Python 編譯語法與 Node `--check`，不執行生成請求。
5. 根索引檢查、workflow 靜態檢查、新 lab CI、獨立審查及遠端 PR 回讀；原 Draft 交付後，2027-01-01 依 owner 授權續行合併與任務板收尾。

宿主真模型的技能載入、研究品質、生圖端到端、瀏覽器視差網站與 WCAG 全面驗收不在此次快照整理範圍。
這些後續實驗須各自有輸入、工具權限及成本界線；本輪不安裝額外宿主、不使用金鑰、不呼叫付費 API。
