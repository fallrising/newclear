# 共享渡口｜多人與持久世界

第一關只問：甲砍的樹、乙走的橋、兩人重連後看的是不是同一世界？不宣稱 MMO 規模。不要求 3D client 或 LLM。先沿用 [openmmo-lab](../openmmo-lab/README.md) 的固定版本與啟動紀錄研究權威判定、持久化及人機共用規則；[OpenMMO](https://github.com/Julian-adv/OpenMMO) 為非商業授權，不把上游 server、素材搬進 MIT 產品。原創最小 server 與非商業 upstream lab 分目錄，不假定 wire-compatible。

## 協定與資料
本地單房間、最多四個席位、每局固定地圖。WebSocket 接入：server 分配 session 與 actor，重連憑本局隨機 token，不接受 client 自報 inventory。首次返回 snapshot(rev,tiles,players,items)；client 送 cmd(id,kind,target)，kind 僅 move/harvest/give/build。單 writer 排隊驗證邊界、距離、資源所有權與數量；成功事件帶連續 rev，拒絕回 reason、不改 rev。發現 rev 缺口重取 snapshot。agent 只換輸入介面，不增權限。

## 持久化與故障
SQLite transaction 同時寫 actor/背包、object 狀態、world.rev、(actor,cmd_id) 唯一結果，commit 後才廣播。重送同一命令先查結果；失去連線不回滾已提交交易。並發採同一棵樹只產一份木材。動畫與 glyph ID 不持久化，client 自行重建。loopback 起步，不做公共帳號、跨區、公會或自主代理。

## 實施順序與驗收
1. 純 reducer + fixture；非法動作不改世界。
2. 接 WS 與兩個獨立瀏覽器 context；甲採木交給乙，乙在斷橋旁修復，兩人過橋。AC-1：同時採集總產量為一、雙方最終 rev 與橋狀態一致，重送不發第二份。
3. 接 SQLite，於 commit 後廣播前中止進程，重啟同一 DB。AC-2：依 Opus 5.5 審查，新增 sessions(room_id,token_hash,actor_id)，首次入房 commit 後才回 token；client 保留 token 與未確認 cmd_id。雙方用舊 token 重連認回原 actor 與同一世界，已花木材不復生；重送原 cmd_id 不增 rev。保存命令序列、rev 與兩端截圖。先證明此切片，再量測人數、延遲、agent 決策成本。本案尚未實作。
