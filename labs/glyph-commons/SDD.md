# C｜共享渡口：可恢復的雙人第一關

**交給多人後端 agent。** 只寫 `labs/glyph-commons/`，獨立分支與 PR。不畫第二套 3D 場景，也不把連線做成 A/B 的前置依賴。交付 Node.js LTS（鎖定一個支援 node:sqlite 的版本）、TypeScript、ws、SQLite，以及兩個瀏覽器可操作的樸素測試面板。參考 [OpenMMO 實驗](../openmmo-lab/README.md) 的權威狀態與持久化方法，不移植非商業授權的程式／素材。

## 第一關與分工
單房最多四席。格座標 x 向東、y 向南，9×7；樹 (2,1)、河 x=4、施工點 (3,3)、橋 (4,3)、燈塔 (7,3)。初始出生 (1,3)，角色可共格。甲在樹四鄰採木，走近乙交付木材，乙在施工點花一份木材修橋，雙方可走上橋到塔。首位到塔點亮公共 beacon，不阻止同伴移動。不得傳輸 mesh、glyph、粒子、鏡頭或材質。測試用房間重置與玩家權限分開；只綁 loopback，不建公共服務。

## 協定與失敗邊界
握手（Opus 5.5 審查修訂）：client 保存高熵秘密 joinId，傳 `{v:1,type:'join',room,joinId}`，之後傳 `{v:1,type:'resume',token}`。服務端回 `{v:1,type:'welcome',selfActorId,token,snapshot}`。DB 保存 joinId 的 hash 與 actor 的唯一映射；若 welcome 遺失，同一 joinId 再 join 認回原席並輪替 token。所有輸出帶 type，錯誤代碼至少含 BAD_VERSION、INVALID_TOKEN、ROOM_FULL、OUT_OF_RANGE、NO_WOOD、ID_CONFLICT。以命名 failpoint 而非 sleep 在 join commit 後 welcome 前斷線，驗證重試不占第二席，另測無效 token 和第五席拒絕。不得記錄 joinId 或 token。

命令輸入 `{v:1,type:'cmd',id,kind,args}`；move 接單格方向、harvest/build 無自由數量、give 接鄰近收件 actorId。服務端依 session 辨認 sender。首次與重連回 `{v:1,rev,players,tree,bridge,beacon}` 全量 snapshot，players 含 id/x/y/wood；tree = standing/stump、bridge = broken/fixed、beacon = off/lit。命令回 ack(id,rev) 或 reject(id,reason)，成功另廣播 snapshot。只套用更新 rev；此小世界全量快照即可恢復，不引入 delta 或外部 broker。首版不接 LLM。

SQLite 單 writer：一筆交易更新物件、玩家與 rev，並保存唯一 (actor,id) 的命令摘要及結果；commit 後才能回覆／廣播。相同 id 與 payload 重送回原結果，同 id 改內容拒絕。sessions(room_id,token_hash,actor_id) 先 commit 再回隨機 token。client 保存 token 和未確認的 id/payload；重連憑舊 token，不靠顯示名稱猜角色。非法距離、資源不足或未知版本回明確原因，不改 rev。

## 開發順序與交付門檻
1. 純世界規則 → SQLite → WS；準備從乾淨 DB 啟動及備份／重跑命令。
2. AC-1：兩個真瀏覽器 context 同時採集只產一木；持有人交給另一人，對方修橋後兩端 rev/背包/橋一致，抵達塔只亮一次。保存序列與畫面。
3. AC-2：在 commit 後廣播前終止服務，以同一 DB 重啟。舊 token 認回原 actor、相同 id 重送不再扣木或增加 rev；再測同 id 改 payload 被拒。記錄重啟前後 snapshot（遮 token）。
4. AC-3：交付版本化示例封包、兩人通關回放與只讀 snapshot→畫面狀態對照表；A 的整合者可據此替換本地 reducer。A 美術未驗收前只在本案面板驗證，不改 A 的入口、不宣稱已交付多人 3D。C 不以 Cinderwatch 的畫質驗收。
