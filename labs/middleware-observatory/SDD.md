# 中間件互動實驗室 SDD

## 需求

Owner 直接指示在 newclear 開 lab，借鑑 Kubernetes3D 的結構與展示方式，逐一呈現 Kafka、Redis、MySQL 及後續常用中間件。工作入口：[issue #1362](https://github.com/fallrising/newclear/issues/1362)。

## 本次可驗收範圍

原創繁中靜態介面、共用情境播放器與元件 inspector、純函式狀態模型、操作前後證據、手動干預、單步／回退／重設、可分享的 hash 路由。Kafka、Redis、MySQL 各至少兩個情境。每個模型有來源、假設與未模擬內容。

首版實作教學子集，不執行真中間件、不連 VPS、不使用憑證、不製造性能數字。不是 Kubernetes3D 的鏡像或 fork；不複製其程式／素材，採用「元件拓撲＋可干預情境＋狀態證據」的思路。

## 依賴方向

`adapters → model contract`；`engine → adapter`；`UI → engine + view projection`。模型不依賴瀏覽器、時鐘、網路或渲染器；情境是模型 action 的列表，操作按鈕與播放器使用同一 transition。回退只是查看過去快照；從過去干預會建立新的事件分支並移除未來歷史。

渲染採原創 CSS／SVG 2.5D 機櫃、狀態燈、資料連線與元件面板；提供平面呈現與 reduced-motion。可點選元件查看事實與規則。畫面播放速度不改變模型時間。

## 初版模型

- Kafka：單 partition、RF=3、acks=all、minISR=2、ELR／unclean election 關閉；ISR 寫入門檻與 consumer 手動 offset 重投。
- Redis：單 key cache-aside；DB 更新不自動更動 cache；邏輯 TTL、讀取、失效與回填。
- MySQL：InnoDB、READ COMMITTED、既存主鍵列等值 UPDATE；排他行鎖、交易私有修改、等待、commit／rollback。

每個模型至少兩個正負流程，必須支援任意已公開操作次序的明確拒絕，不能靠固定腳本直接切換畫面。

## 驗收

沿用 [SUCCESS](SUCCESS.md) 的 AC-01 至 AC-07；不另訂第二套標準。真實產品相容性與實機故障重現不在本次模擬模型驗收內，後續可透過同一事件契約接入觀測 adapter。
