# 上游來源、授權與更新

## 固定來源

| 欄位 | 值 |
| --- | --- |
| Repository | https://github.com/google-gemini/demolab |
| Commit | `19edd061dae1c4d792928177b7b8a16f0de8e7b6` |
| Tree | `8859a76b45dfc758b32e7f442a2602849db7748f` |
| 上游提交日 | 2026-12-24 |
| 收錄查核日 | 2026-12-28 |
| 範圍 | 完整 tree 的 22 個 blobs，177,801 bytes；無 Git 歷史 |
| 本地位置 | `vendor/demolab/` |
| 修改 | 無；本層導覽、規格與離線檢查為 newclear 新增 |
| 授權 | Apache-2.0；保留 LICENSE、copyright 與 SPDX |
| NOTICE | 固定版本沒有 NOTICE，未虛構上游 NOTICE |

已透過 GitHub app 讀取固定 commit 的 tree 與所有原檔，逐檔重算 Git blob SHA、大小及 mode，之後產生 [upstream.lock.json](upstream.lock.json) 的 SHA256。
完整快照保留 `.agents/plugins`、`.claude-plugin`、`.codex-plugin`、`.cursor-plugin`、`.github/CODEOWNERS`、`plugin.json` 與所有 skills 配套；
這些 metadata 位於 lab 的 vendor 子目錄，不會成為 newclear 根的插件設定或 GitHub workflow。

原始 LICENSE 最後有一個空白行；本層 [.gitattributes](.gitattributes) 僅對該檔停用 `blank-at-eof` 的格式診斷，
以保留完整上游 bytes。其他 whitespace 規則照常執行，LICENSE 本身仍必須通過完整 hash／mode 核對。

## 哪些是包裝，哪些是原件

`vendor/demolab` 所有 bytes 都屬於上游固定版。不要直接翻譯、修補或安裝依賴到該目錄。
繁中說明、prompt 範例、驗證腳本、CI 與 task/evidence 位於 lab 層。
若需要行為修正，先在工作副本實驗，留下明確的 patch 與原因；另開里程碑決定是否維護 fork。

## 後續更新流程

更新採人工檢視的工作分支與 PR，沒有 cron、自動追 main 或執行遠端腳本。

1. 先讀 [SUCCESS](SUCCESS.md) 與 [任務板](docs/tasks/BOARD.md)，記錄候選完整 commit SHA；不要用 `main` 或可移動 tag 當 pin。
2. 在獨立目錄取得候選 repository，讀候選 diff、LICENSE／NOTICE、四個 SKILL、scripts 與 lockfile；特別檢查新增外連、API、金鑰讀取、命令執行與輸出覆寫。
3. 以 `git archive <完整SHA>` 匯出 tracked files 到新的暫存目錄，排除 `.git`、套件 cache 與使用者的輸出；保留 Git file modes。若用 GitHub app，按該 commit 的完整 tree 取 blobs 並逐一核對 SHA。
4. 比對目前 `vendor/demolab` 與候選目錄，確認新增／刪除檔案與授權邊界；在工作分支替換快照，重新產生 lock 的全部 file entries。不要只改 `commit` 或刪掉 hash 不符的項目。
5. 每個 file entry 要記錄 repository-relative `path`、Git `mode`、byte `size`、`git_blob_sha` 與 `sha256`。Git blob hash 是 `SHA1("blob " + 十進位byte長度 + NUL + 原始bytes)`；SHA256 直接算原始 bytes。`tree_sha` 取固定 commit 的 root tree。這些只核對來源一致性，不代表安全審查。
6. 更新 README 的技能、依賴、pin、範例及本頁；按變更更新負例與證據，再跑 `make check`、根索引及適用 CI／獨立審查。
7. 提交 Draft PR，記錄新舊 SHA、逐檔 diff、測試、未跑的模型/API 項目；依當次 owner 授權決定後續合併，不跳過審查。

需要退回時，在新分支以一般 commit 恢復上一份已知快照與對應 lock／文件；保留 PR 記錄，不改寫既有歷史。
已安裝到目標專案的技能是另一份副本，lab 更新不會偷偷替換它；先比對該副本的 `DEMOLAB-UPSTREAM.lock.json` 再安排更新。

## 已知限制與後續實驗

- 本次完整性驗證與語法檢查沒有呼叫雲端 API，因此沒有證明 `gemini-nano-banana-3` 在某帳戶或地區可用，也沒有驗證價格。
- 上游 plugin metadata 的版本是 1.3.0，skills frontmatter 是 1.0.0；以完整 Git SHA 識別這份快照，避免把兩種版本號混用。
- `deep-research` 與 `research-visuals` 依賴宿主的工具和產物目錄；agent 名稱、工具名或輸出目錄不適用時，依目標專案的實際能力調整工作方式並保留缺口。
- `research-visuals` 無 image tool/key 的 code 路徑，適合先做免費用量以外不新增 API 呼叫的實驗；這不保證 coding agent 本身免費。
- `nano-banana-parallax` 是製作流程和 helper，不附現成可玩的網站；需另外設計、生成或提供素材、實作網站與 QA hooks。

下一輪可選一個公開研究題目，實際跑 `deep-research + research-visuals`，保存工具能力、來源、輸出及品質驗收；生圖或完整視差網站另立輸入與成本上限。

## 一手參考

- [固定版上游 README](https://github.com/google-gemini/demolab/blob/19edd061dae1c4d792928177b7b8a16f0de8e7b6/README.md)
- [固定版來源 tree](https://github.com/google-gemini/demolab/tree/19edd061dae1c4d792928177b7b8a16f0de8e7b6)
- [本地 Apache-2.0 LICENSE](vendor/demolab/LICENSE)
- [本地 Gemini API invocation reference](vendor/demolab/skills/research-visuals/references/nano-banana-3.md)
- [Vercel skills CLI](https://github.com/vercel-labs/skills/blob/main/docs/commands.md)
- [Codex skill discovery](https://learn.chatgpt.com/docs/build-skills)
- [Claude Code skills](https://code.claude.com/docs/en/skills)
- [Gemini CLI skills](https://geminicli.com/docs/cli/skills/)
