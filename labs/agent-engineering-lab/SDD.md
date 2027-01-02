# 實驗設計

能否只改任務入口，讓三個宿主指出同一個專案的執行方式、權限邊界與尚未驗證的功能？

## 來源與取捨

- [Claude Code 編排](https://github.com/shanraisshan/claude-code-best-practice/blob/75efbc5af24d45bd5657ac40932f58bbcfb6dd10/orchestration-workflow/orchestration-workflow.md) 將命令、取數 agent 和呈現技能分開。
- [Codex 版本](https://github.com/shanraisshan/codex-cli-best-practice/blob/3fb96c1b2b4dd99474c20c82e583db9679a5140d/README.md) 由主代理傳遞資料給技能。

這裡將取數限制為固定的合成 repo 摘錄，模型只負責抽取。Python 負責逐欄驗收，方便區分「拿到不同版本」和「對同一份資料解讀不同」。未複製上游權限、hooks 或程式碼。

## 契約與獨立驗證

1. AC-01 的 prompt 子命令將宿主提示、共用 [Skill](skills/repository-research/SKILL.md)、標有行號的材料串接到 stdout。手動交付可排除自動探索差異。
2. AC-02 的 check 子命令逐份讀 UTF-8 JSON，以 [人工標註](expected.json) 作為固定案例的判準。對應材料見 [sample.md](sample.md)。版本、答案、行號都必須一致，鍵值不得重複或增減。
3. AC-03 的失敗按檔案及欄位回報，繼續處理下一份。全部通過退出 0，任一不合退出 1，參數錯誤退出 2。只讀明示檔案，永不按報告內的路徑開檔。
4. AC-04 以新對話分別跑三次，每次只送一份 prompt，不開檔案或網路工具。記錄宿主、模型版本、日期、原始回覆與失敗欄位，按宿主報告通過數 / 3。缺失回覆計失敗。先看版本，再比較各欄。若某宿主反覆引用路線圖作為現況，先改共用證據規則，再用新案例重測。

單一案例只測有界抽取，無法推論一般 repo 理解能力。換題須同步改版本及人工標註，禁止用受測模型的輸出更新判準。
