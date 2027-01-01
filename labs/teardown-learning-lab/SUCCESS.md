---
project: labs/teardown-learning-lab
purpose: 以可驗證模型、事件重播及學習活動研究互動拆解如何幫助理解系統因果
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2027-01-01
source_commit: 4fa382c721fa88771108cb5a9f396c7d41f341c7
---

# 驗收入口

## 主線與範圍

主線目標是讓學習者以一般 queue 的 ACK gap／冪等模型完成預測、干預、解釋與遷移，並讓模型與介面的可觀察輸出有可重現證據。設計以 [SDD](SDD.md) 為準。

本次 [issue #1374](https://github.com/fallrising/newclear/issues/1374) 只交付來源分析、技術方案、固定驗收條件與後續驗證計畫（AC-01～AC-04）。下列 runtime／真人 AC 保留為主線缺口，不代表本輪已獲實作授權。任務位置見 [BOARD](docs/tasks/BOARD.md)。

非目標：真 queue／資料庫產品相容測試、真實故障部署、Kafka UI 重製、共享套件抽取、機械 3D、物理性能求解、持續 LLM 服務、音效／音樂、對外部署及可用版本標記。公開文件只含合成資料與公開來源。

## 驗收條件

依根檢查器統一使用 `AC-01`～`AC-09`。issue 初始文件代號 `TL-D01`～`TL-D04` 依序對應 `AC-01`～`AC-04`，內容不變；runtime 與真人條件依序為 `AC-05`～`AC-09`。

| AC | Given / When / Then | 狀態 | 證據／缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 固定 teardown 來源及既有 lab，When 審閱來源分析，Then 能逐項定位原碼、說明重用關係、區分幾何／近似／實測／設計設定，且不把內部一致宣稱為物理或教學驗證 | passed | [來源檢視](docs/source-review.md)；2027-01-01 獨立來源／文件審查通過 |
| AC-02 | Given 初始點數 0 與 M1 加 10，When 審閱模型方案，Then 五個案例的 10／10／20／10／0、交易邊界、租約、舊 ACK 拒收、事件排序及回放分支皆有唯一可實作語義 | passed | [SDD](SDD.md)、[驗證計畫](docs/validation-plan.md)；2027-01-01 獨立文件覆核通過，索引／fork／stale ACK 歧義已修正 |
| AC-03 | Given 一般 queue 首題，When 審閱正反情境與實作規劃，Then 10／10／20／10／0、原子性前提及 Kafka offset 差異明確，未來 3D 僅為提案，且重用調查、技術取捨與分層驗證沒有偽稱 runtime 已存在 | passed | [SDD](SDD.md)、[驗證計畫](docs/validation-plan.md)；2027-01-01 獨立文件覆核通過，索引／fork／stale ACK 歧義已修正 |
| AC-04 | Given 預定文件提交，When 執行根契約與導航檢查並審查公開邊界，Then 索引、來源、任務與證據可核對，無私人資訊或未實作能力宣稱 | passed | 根結構／導航、whitespace、公開邊界審查與 [PR #1378](https://github.com/fallrising/newclear/pull/1378) 候選提交的兩項 GitHub CI 通過；遠端 tree 與本地一致，詳見下方紀錄 |
| AC-05 | Given 實作後的純模型，When 執行五個固定情境與非法操作序列，Then 結果及每一步不變量符合規格，輸入狀態未被改寫 | pending | runtime 未實作；需真正執行模型的測試 |
| AC-06 | Given 固定版本、seed 與事件紀錄，When 重播、分支、匯出及再匯入，Then 狀態、事件原因、順序與分支識別一致，錯版本及無效紀錄明確拒收 | pending | engine／格式未實作；需原始紀錄與測試結果 |
| AC-07 | Given 已實作介面，When 桌面、窄螢幕、鍵盤及 reduced-motion 操作，Then 圖、readouts、解說來自同一狀態且可停／手動恢復，無閒置自動播放 | pending | 需真瀏覽器與無外部請求證據 |
| AC-08 | Given 可交付候選版本，When 依文件在乾淨環境重建，Then 固定 runtime／依賴、啟動、檢查、CI 與獨立審查皆可重現 | pending | 尚無套件、lockfile、啟動或元件 CI；不得引用其他 lab 的結果 |
| AC-09 | Given 未預先看到答案的學習者，When 完成預測、干預、解釋與陌生題遷移，Then 依事先固定 rubric 記錄理解及誤解，結果可判定是否支持有限的教學目標 | pending | 需依[驗證計畫](docs/validation-plan.md)事先固定題目、門檻與真人試用；模型測試不能替代 |

## 啟動與驗證

目前從 [README](README.md) 閱讀文件，沒有 runtime 啟動命令。文件整合須遵循[根 AGENTS](../../AGENTS.md)與[項目主線規範](../../docs/project-success.md)；新檔先納入 index，更新 inventory／生成索引後，再執行根 `python3 scripts/check_indexes.py` 與 `git diff --cached --check`。這些檢查不代表產品可執行。

未來實作依[驗證計畫](docs/validation-plan.md)逐層補證據，實際命令須與當時存在的 manifest、工具版本及根 CI 一致，不預填通過結果。

## 現況與缺口

`2027-01-01`：根據 newclear `5d7fcfcf3811235a18c562ad4933d43f2d0bcde8` 的現行契約與 teardown `a91262ac1109051e014662d42ecb0b7bc1f113b1` 的原碼檢視建立方案。這是來源與設計紀錄，沒有安裝／執行 teardown，沒有實作本 lab。AC-01～AC-04 的文件審查、結構檢查與候選提交 CI 已通過。AC-05～AC-09 的 runtime 與真人項持續 pending。


文件整合基準為 `4fa382c721fa88771108cb5a9f396c7d41f341c7`。2027-01-01 在完整 repo 根目錄以 Python 3.12.16、opencc-python-reimplemented 0.1.7 執行現行檢查：`python3 scripts/check_indexes.py` 通過 72 個項目契約與 11 個 llms.txt 導航，`python3 -m unittest discover -s scripts/tests -v` 為 21/21 通過，`git diff --cached --check` 通過。這是文件／治理檢查，沒有執行本 lab runtime。獨立 reviewer 複核來源及修訂後規格，最後無 blocker／major／minor；候選提交 `2508e21584ce9098938a10b1b86950342c636912` 的 [CI run 53093961732](https://github.com/fallrising/newclear/actions/runs/53093961732) 與 [CI run 53093961731](https://github.com/fallrising/newclear/actions/runs/53093961731) 均 success；GitHub commit 回讀的 tree `60629e12b3dfa8164bb47f546d87afdcb9abc7c6` 與本地候選完全一致。此後僅補本 SUCCESS 驗收紀錄與 BOARD 活動時間；最終 head 仍須通過同一 PR 的檢查後才合併，合併／結案證據由 PR 與 BOARD 保存。

缺口：adapter 相容性決策、模型與 UI、版本化紀錄格式、真瀏覽器證據、真人教學試用及可重現交付。來源分析不保證上游物理正確或教學有效。

## 可用版本

`none`。主線仍 incomplete。文件里程碑合併也不建立 usable tag、不宣稱可啟動產品或已部署服務。
