---
project: labs/gamecraft-study
purpose: 從可重跑的第三方遊戲提煉可移植的遊戲製作模板
kind: lab
mainline: incomplete
usable_tag: none
reviewed: 2026-12-01
source_commit: 5d1f95012571f205ef5c0a566ff7ed56632a78a5
---

# Gamecraft Study Lab — 成功契約

## 主線與範圍

第一個研究案例是 Cinderwatch，目標是把觀察轉成能驗證的[場景模板](SDD.md)。本輪只交研究與規格，不宣稱自己的場景已可玩。後續候選以 Godot 為主手，獨立瀏覽器預覽只證明共用素材可讀；不承諾兩端重做整款遊戲。

## 驗收條件

| ID | Given／When／Then | 狀態 | 證據或缺口 |
|---|---|---|---|---|
| AC-01 | Given 固定上游與原始產物，When 重建並在瀏覽器啟動指定 seed，Then 記錄位元相符、真實運行狀態及測試邊界。 | passed | 本機通過；[Cinderwatch 重跑紀錄](docs/cinderwatch.md) |
| AC-02 | Given 第一案，When 拆開規則、渲染、美術、聲音與交付，Then 每項有來源、可採用抽象與不照搬的理由，並有原創場景範例。 | passed | 文件完成；[研究](docs/cinderwatch.md)、[SDD](SDD.md) |
| AC-03 | Given 後續獲准的原創測試場景，When 在 Godot 開啟、接手並重播，Then 可走完同一條互動且能檢視事件、畫面與音訊證據。 | pending | 待實作與驗收 |
| AC-04 | Given 同一內容包，When 瀏覽器載入，Then 同一圖集與場景標記可在網頁辨識，與 Godot 共用來源且不需要複製玩法。 | pending | 待實作與驗收 |

## 現況與缺口

已有上游固定版本證據、模板設計與引用。尚無我們自己的 Godot runtime、跨端消費證據、音訊輸出或真人可玩性結論。另案核准後先走一條小場景，不增加角色／地圖清單來冒充進度。

## 啟動與驗證

上游重建、Chromium 驗證與限制見[研究紀錄](docs/cinderwatch.md)。第一方 lab 尚無可執行入口。結構檢查由 repo 根執行 `python3 scripts/check_indexes.py`，不能代替 runtime。

## 可用版本

`usable_tag: none`。未實作主線，無發版或部署。
