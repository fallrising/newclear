---
project: labs/pixelorama-class-showcase
purpose: 驗證 Pixelorama 素材管線與四職業能力值展示
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-01
source_commit: f2e2772bfb635cdb92730e0cb5a6cc8a81c88045
---

# 四職業能力圖鑑：成功契約

## 主線與範圍

以 Pixelorama 原生素材，完成魔法師、騎士、射手、治療師的單頁能力展示。需求與固定 AC 以 [SDD](SDD.md) 為準。已有一位魔法師的本機預覽，不是完整四職業產品。來源 commit 是本輪核對的 repo 基準。

不做完整 RPG／MMORPG、ASCII 世界、後端、多人、付費或公開部署。進度以 [任務板](docs/tasks/BOARD.md) 為準，驗收以 [證據紀錄](docs/acceptance.md) 為準。

## 本次切片：魔法師本機預覽

只驗證 AC-01／02／06 的魔法師部分：真原生工程、固定版本 CLI 匯出、瀏覽器待機與一次火球、修改顏色後頁面更新。其他職業與完整 AC 不在本輪；不發布、不部署。

## 本輪切片：清晰度 A/B

沿用原 48×48 圖集與動畫（AC-02／05 的單角色局部驗證）。A 保留原預覽，B 使用整數裝置像素倍率與較亮背景；驗證切換、窄視窗／非整數 DPR、火球不重置。改善與否由 owner 在原裝置比較；不重畫素材，也不擴為完整 AC。

## 驗收條件

| AC ID | Given／When／Then | 狀態 | 證據或缺口 |
| --- | --- | --- | --- |
| AC-01 | Given 四個原生 .pxo 與固定工具，When 真正開啟並匯出，Then 每職業 10 格、時間與來源契約成立。 | pending | 魔法師原稿與真 CLI 已驗；尚缺其餘三職業。 |
| AC-02 | Given 真匯出產物，When 啟動頁面切換職業，Then 圖像、名稱、能力與技能一致且無載入錯誤。 | pending | 魔法師 adapter 與 Chromium 已驗；未驗四職業切換。 |
| AC-03 | Given 合法與非法等級，When 計算與比較能力，Then 符合 oracle 並拒絕非法輸入。 | pending | 僅設計數值表，尚無產品純函數與 UI 測試；詳見 SDD §4、§7。 |
| AC-04 | Given 動畫狀態，When 播放、連點、切換與暫停，Then 無重入或殘留且減少動態模式成立。 | pending | 尚無動畫 runtime；詳見 SDD §7。 |
| AC-05 | Given 桌面／手機視窗，When 鍵盤與觸控操作，Then 可達、可讀、不溢位且四職業可辨識。 | pending | 尚無真實畫面、跨瀏覽器或人工視覺驗收；詳見 SDD §7。 |
| AC-06 | Given 同原稿與固定工具，When 重複匯出及修改一個可辨識像素，Then 輸出可重現且網頁反映修改。 | pending | 魔法師兩次匯出一致、原生像素改動回讀已驗；其餘職業未驗。 |
| AC-07 | Given 乾淨 checkout，When 安裝、測試、build、preview，Then 核心流程可重現且沒有外部服務或不明素材。 | pending | 尚無執行專案與乾淨環境重現；詳見 SDD §7。 |

## 現況與缺口

已建立設計：四職業、能力公式、頁面互動、素材規格與逐 AC 實作順序。這是文件產物，不是 runtime evidence。

魔法師已用真 Pixelorama 儲存及匯出、由實際瀏覽器播放；兩次匯出 RGBA 相同，修改法杖一像素後頁面讀到了新色。待完成：其餘職業素材、完整能力 UI 與跨瀏覽器、owner 視覺驗收及獨立審查。

## 啟動與驗證

魔法師預覽：在本目錄執行 `python3 preview/build.py --output /tmp/mage-preview.html` 並用瀏覽器開啟。Chromium 驗證了火球播放及原生像素修改的回讀；完整 AC 仍待驗收，見[證據](docs/acceptance.md)。文件／索引入口為根目錄 `python3 scripts/check_project_success.py --projects labs/pixelorama-class-showcase` 與 `python3 scripts/check_indexes.py`；本輪實際執行範圍及限制記在 [驗收紀錄](docs/acceptance.md)。

素材操作規格見 [Pixelorama 管線](docs/pixelorama-pipeline.md)。該文件中的 CLI 是待實測的範本，不是成功紀錄。

## 可用版本

`usable_tag: none`。AC-01–07 均待實作／實測；不建立 release、usable tag 或部署。Draft PR 只供審閱 SDD，未合併前任務板不標 done。
