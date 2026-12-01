# Pixelorama Class Showcase — 四職業能力圖鑑

> **狀態：魔法師素材已有本機瀏覽器預覽；完整四職業主線未完成。** 驗收、缺口與版本見 [SUCCESS.md](SUCCESS.md)；`usable_tag: none`。

以魔法師（Mage）、騎士（Knight）、射手（Archer）、治療師（Healer）的角色能力頁，驗證 **Pixelorama 原生素材 → spritesheet／JSON 匯出 → 瀏覽器展示** 的完整路徑。Pixelorama 是素材編輯器，不是這個 Demo 的遊戲引擎。

目前可看魔法師待機，按「展示火球」播放一次後回待機。用「A 原版／B 清晰版」比較同一素材；B 對齊整數裝置像素倍率並用較亮背景，不增加原稿細節。完整能力值、其他三職業與跨瀏覽器驗收不在此切片。

## 入口

- [SDD](SDD.md)：四職業、數值、互動、資料契約、驗收與實作順序。
- [素材管線](docs/pixelorama-pipeline.md)：原生工程、真 CLI 匯出、授權與可重現要求。
- [任務板](docs/tasks/BOARD.md)：認領、每條 AC、進度與唯一下一步。
- [驗收紀錄](docs/acceptance.md)：文件與 runtime 證據分開記錄。
- [Issue #834](https://github.com/fallrising/newclear/issues/834)：需求與承接入口。

## 預定使用情境

開啟本機頁面 → 選職業 → 看像素角色與六項能力 → 調整 Lv.1–20 → 預覽招牌技能 → 回到待機。桌面與手機使用同一套資料，文字採繁體中文＋英文職業名。

不做帳號、後端、戰鬥結算、背包、交易、多人同步、LLM provider、付費素材或公開部署；不修改既有 OpenMMO lab。這是獨立的素材／UI 實驗，不是 ASCII MMORPG 的替代實作。

## 啟動與檢查

從本目錄執行 `python3 preview/build.py --output /tmp/mage-preview.html`，用瀏覽器開啟生成的 HTML。不需 npm、伺服器、API key 或外網。重新編輯、匯出與測試方式見[驗收紀錄](docs/acceptance.md)。
