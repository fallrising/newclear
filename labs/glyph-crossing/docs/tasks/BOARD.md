# 霧渡口實驗任務紀錄

2026-12-01 已依 owner 決定封存。下列里程碑與狀態保留作歷史紀錄。T-0001 第 3、4 項在封存時待驗，已停止排程。[封存決策與試玩回饋](../../SUCCESS.md#封存回顧)

## T-0001

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | Given 斷橋 When 嘗試渡河 Then 保持西岸座標 | AC-1 | done | 2026-11-30T06:19:43Z | 2026-11-30T06:56:55Z | 2026-11-30T06:56:55Z |
| 2 | Given 新局 When 採木修橋抵達燈塔並重玩 Then 過關後還原 | AC-2 | done | 2026-11-30T06:19:43Z | 2026-11-30T06:56:55Z | 2026-11-30T06:56:55Z |
| 3 | 初見者無提示試玩（封存時未執行） | AC-3 | todo | — | — | — |
| 4 | 航標石塔與逐板施工已重拍，兩份獨立人審由 owner 延期 | AC-4 | todo | 2026-11-30T06:42:00Z | — | 2026-11-30T07:15:58Z |
| 5 | 後續調整霧渡口的美術風格，強化渡口本身的視覺辨識度 | AC-4 | done | 2026-12-01T06:17:03Z | 2026-12-01T06:28:47Z | 2026-12-01T06:28:47Z |

[第一關渡口地景 PR #1281](https://github.com/fallrising/newclear/pull/1281) 已合併。西岸收纜絞盤美術已交付，[桌面](../../evidence/shore-winch/desktop.jpg)與[手機前後對照](../../evidence/shore-winch/mobile.jpg)均已審閱。第 3、4 項真人驗收繼續延期。

[實作 PR #1098](https://github.com/fallrising/newclear/pull/1098) 已合併，遠端元件與取證版本相同。AC-3 與 AC-4 的真人結果待登錄。

代理試玩的第一輪設計回顧已收錄[空手採木與帶木施工的互動回饋](../../evidence/interaction-feedback/README.md)，含原始片段、修改決策及重跑方式。

[枯樹採木線索的純畫面對照](../../evidence/visual-cues/README.md)記錄兩個模型各兩局的基線、單一場景改動與重測。真人驗收仍延期。

[施工格實測](../../evidence/bridge-site/README.md)與 [Opus 5.5 的美術、劇本、代碼評審](../../evidence/bridge-site/opus-review.md)已登錄，供後續第一關設計回顧。

## T-0002　旅人背負木料

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 採木後背料、鋪橋後卸料、持木重置 | AC-2 | done | 2026-11-30T11:24:00Z | 2026-11-30T11:27:44Z | 2026-11-30T11:27:44Z |

依[上輪 Opus 評審](../../evidence/bridge-site/opus-review.md)，讓旅人背上的木料表示持有材料，橋頭木槌繼續表示可在腳下施工。純畫面對照採用固定鏡位與朝向：[採木前](../../evidence/3d/wood-empty.png)／[採木後](../../evidence/3d/wood-carried.png)，以及[施工前](../../evidence/3d/site-ready.png)／[施工後](../../evidence/3d/site-unloaded.png)。

[角色局部放大對照（左空手、右背料）](../../evidence/3d/wood-comparison.png)由同一對採木影格等比例裁切、放大兩倍。

[實作 PR #1116](https://github.com/fallrising/newclear/pull/1116) 已合併。核對遠端版本 `89bb2a687d96044b8594d527063bfc15f3f7124f` 的元件內容與測試分支相同。三項規則測試、Chromium 鍵盤通關與持木重置、索引及 GitHub validate 均通過。真人辨識度待驗。

## T-0003　第一關背料版限時試玩

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 重播基線、四局純畫面試玩、Opus 範圍審查及交接 | AC-2；AC-3/4 延期 | done | 2026-11-30T11:38:00Z | 2026-11-30T11:44:54Z | 2026-11-30T11:44:54Z |

[背料版限時交接紀錄](../../evidence/timber-trials/README.md)

[試玩與交接 PR #1119](https://github.com/fallrising/newclear/pull/1119) 已合併，遠端元件與驗證版本一致。四局按預算收尾，保留背料，第一關自動調整結束。

## T-0004　第二關引航燈紙上設計

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 一頁草圖走查選對與選錯修正兩條路徑 | 第二關紙上提案 | done | 2026-11-30T12:03:00Z | 2026-11-30T12:04:28Z | 2026-11-30T12:04:28Z |

[第二關提案與開場草圖](../ferry-lights.md)。Claude Code Opus 5.5 讀圖後，從塔腳往北一步點燈成功；先南一步選錯，再北行兩步也能靠岸。它指出「走到燈旁」與「燈在格內」可能差一步。定稿統一為站上燈格按 E，並寫明塔腳按 E 的結果。兩條路徑依定稿核對一致。此為紙上走查；第一關 AC-3/4 仍待真人驗收。

[設計 PR #1125](https://github.com/fallrising/newclear/pull/1125) 已合併，遠端提案與審查修訂版一致。

## T-0005　第二關開場美術試作

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 產出可編輯原畫、渲染預覽及作者分工 | 第二關引航燈美術試作 | done | 2026-11-30T14:50:13Z | 2026-11-30T14:59:17Z | 2026-11-30T14:59:17Z |

[Neon 合作概念圖與分工](../ferry-lights.md#開場美術試作)。已核對 SVG 可解析、960 × 540 PNG 可渲染，以及船位、兩排浮標、塔火與未點亮的兩座岸燈。此圖供美術方向 review。

[美術 PR #1129](https://github.com/fallrising/newclear/pull/1129) 在[主線索引修復 #1130](https://github.com/fallrising/newclear/pull/1130) 後通過 CI 並合併。已逐檔比對 main 上的 PNG、SVG 與本機原稿，兩者均一致。玩家能否從構圖認出北泊位，仍待試玩。

## T-0006　中央橋板材質試用

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 同鏡位比較一塊橋板、驗證通關與重置 | AC-1/2，AC-4 試拍 | done | 2026-11-30T12:02:50Z | 2026-11-30T15:09:06Z | 2026-11-30T15:09:06Z |

[固定鏡位實拍](../../evidence/plank-trial/comparison.png)及[逐像素比對](../../evidence/plank-trial/result.json)已完成。試用入口使用 plank=glyph。

## T-0007　航標燈照亮石墩

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 固定鏡位重播點塔與重置，檢視航標燈落在石墩上的縮圖 | AC-2，AC-4 試拍 | done | 2026-11-30T14:59:00Z | 2026-11-30T15:11:04Z | 2026-11-30T15:11:04Z |

[原版與候選畫面](../../evidence/beacon-light/README.md)

[橋板試用 #1127](https://github.com/fallrising/newclear/pull/1127) 與[航標燈 #1134](https://github.com/fallrising/newclear/pull/1134) 已合併；整合版兩組鍵盤與畫面驗收結果一致。

## T-0008　引航燈靜圖盲測

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 兩個代理各讀一次無標註開場圖 | 引航燈靜圖盲測 | done | 2026-11-30T15:08:27Z | 2026-11-30T15:11:58Z | 2026-11-30T15:11:58Z |

[兩份原答、選燈依據與決定](../../evidence/ferry-light-reading/README.md)。[PR #1136](https://github.com/fallrising/newclear/pull/1136) 合併後已核對遠端證據。

## T-0009　北水道浮標 A/B

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 固定原圖，只移動北側三枚浮標，兩個模型各盲讀 A、B 一次 | 第二關靜圖 | done | 2026-11-30T15:16:41Z | 2026-11-30T15:23:46Z | 2026-11-30T15:23:46Z |

[PR #1141](https://github.com/fallrising/newclear/pull/1141) 已合併。兩個模型在 A、B 均選對北側碼頭，保留原版 A。[比較圖與四份盲測記錄](../../evidence/north-buoy-ab/README.md)

## T-0010　第一關岸邊繫纜樁

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 製作一座靜態繫纜樁，檢查開場縮圖及鍵盤通關、重置 | AC-1/2，AC-4 試拍 | done | 2026-11-30T15:37:00Z | 2026-11-30T15:47:07Z | 2026-11-30T15:47:07Z |

[兩版實拍與判讀](../../evidence/mooring/README.md)。Opus 與 Neon 決定保留原版西岸。

[里程碑 PR #1146](https://github.com/fallrising/newclear/pull/1146) 已合併。

## T-0011　WebGL 恢復後續玩

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 持木時中斷繪圖，恢復後續玩、修橋點塔並重置 | AC-1/2 | done | 2026-11-30T15:48:18Z | 2026-11-30T15:50:39Z | 2026-11-30T15:50:39Z |

依[Opus 的審查紀錄](../../evidence/bridge-site/opus-review.md)處理 WebGL 恢復。從元件目錄執行 `node experiments/verify-context.mjs`（與 verify.mjs 共用 Playwright、CHROME 設定）。Chromium 159.0.8154.6 在兩種 HUD 模式各中斷與恢復兩次；中斷期間按 R 和方向鍵均保有木料與位置，恢復後固定時間影格逐位元相同，並能修橋、到塔、重置。三項規則測試通過。此測試由 WebGL 擴充觸發中斷。

[修正 PR #1149](https://github.com/fallrising/newclear/pull/1149) 通過 CI 並已合併。主線程式及瀏覽器測試與核對版本一致。

## T-0012　3D 操作列顯示可執行的動作

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 對齊 E 按鈕與可採木、可鋪板條件 | AC-2 | done | 2026-11-30T15:55:34Z | 2026-11-30T15:57:03Z | 2026-11-30T15:57:03Z |

3D 操作列沿用規則判斷來標示動作。從元件目錄執行 `node experiments/verify-action-button.mjs`；Chromium 159.0.8154.6 以鍵盤移動及畫面按鈕確認空手提示、採木、錯格提示、鋪板、重置。三項既有規則測試通過。

[里程碑 PR #1152](https://github.com/fallrising/newclear/pull/1152) 收錄產品決策、程式變更與逐項瀏覽器結果。CI 通過後合併，已核對主線程式與測試。

## T-0013　操作列互動與方向名稱

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 3D 與 2D 操作列明確標示 E 及方向按鈕，重播鍵盤及按鈕路徑 | AC-1/2，操作列 | done | 2026-11-30T15:53:43Z | 2026-11-30T16:01:36Z | 2026-11-30T16:01:36Z |

[產品與美術決策、實拍及瀏覽器驗收](../../SUCCESS.md#操作列互動與方向名稱)

[程式與驗證 PR #1155](https://github.com/fallrising/newclear/pull/1155) 已合併。3D 保留情境動詞，2D 使用固定動詞，兩個入口共用方向名稱。

## T-0014　長按鍵盤互動

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 保留採木、鋪板成功訊息，驗證 R 重玩與方向鍵連走 | AC-2 | done | 2026-11-30T16:00:00Z | 2026-11-30T16:04:16Z | 2026-11-30T16:04:16Z |

[長按驗證](../../experiments/verify-held-keys.mjs)在基線重現第二個 E keydown 蓋掉採木訊息；修正後 Chromium 159 長按 E/R、重新按下與方向鍵連走通過。

[里程碑 PR #1157](https://github.com/fallrising/newclear/pull/1157) 記錄產品決策、程式變更及修正前後驗證。CI 通過後合併，已核對主線程式與測試。

## T-0015　2D 對照版鍵盤操作

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 對齊兩入口的瀏覽器快捷鍵與長按行為，驗證採木與鋪板回饋 | AC-2 | done | 2026-11-30T16:06:10Z | 2026-11-30T16:08:27Z | 2026-11-30T16:08:27Z |

[產品決策與修正前後的瀏覽器結果](../../SUCCESS.md#2d-對照版鍵盤操作)

[程式與驗證 PR #1162](https://github.com/fallrising/newclear/pull/1162) 已合併。

## T-0016　無 WebGL 時切換 2D

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 隱藏失效的 3D 操作列，以鍵盤進入 2D 完成第一關 | AC-1/2，備用入口 | done | 2026-11-30T16:09:23Z | 2026-11-30T16:12:10Z | 2026-11-30T16:12:10Z |

[無 WebGL 瀏覽器驗證](../../experiments/verify-fallback.mjs)以 Chromium 的停用 WebGL 參數從 3D 首頁出發，用 Tab、Enter 進入 2D 對照版，採木、鋪板、到塔並重置。

[里程碑 PR #1165](https://github.com/fallrising/newclear/pull/1165) 含產品決策、程式變更及修正前後驗證。CI 通過後合併，已核對遠端程式及測試。

## T-0017　手機觸控按鈕

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 兩入口於 320px 觸控視窗可點擊操作與通關，核對桌面佈局 | AC-2，觸控操作 | done | 2026-11-30T16:11:52Z | 2026-11-30T16:16:31Z | 2026-11-30T16:16:31Z |

[程式與驗證 PR #1170](https://github.com/fallrising/newclear/pull/1170) 已合併。[決策、觸控列實拍及雙入口實測](../../SUCCESS.md#手機觸控操作列)

## T-0018　2D 移動回饋

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 成功移動後清除舊動作訊息，保留終點回饋 | AC-1/2 | done | 2026-11-30T16:17:54Z | 2026-11-30T16:19:20Z | 2026-11-30T16:19:20Z |

[瀏覽器回歸](../../experiments/verify-fallback.mjs)從斷橋退回 (2,3)，核對狀態列，再採木、鋪板、到塔與重置。

[里程碑 PR #1172](https://github.com/fallrising/newclear/pull/1172) 含產品決策、程式變更及修正前後驗證。已核對主線程式與測試。

## T-0020　3D 減少動態效果

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 隨系統偏好暫停環境動態並立即呈現完工與勝利狀態，核對正常模式 | AC-2，動態呈現 | done | 2026-11-30T16:19:18Z | 2026-11-30T16:25:40Z | 2026-11-30T16:25:40Z |

[里程碑 PR #1177](https://github.com/fallrising/newclear/pull/1177) 已合併。[產品決策與逐幀驗證](../../SUCCESS.md#減少動態效果)

## T-0019　2D 完工後的目的地提示

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 修橋後再互動指向東岸燈塔，重置後回到採木提示 | AC-2 | done | 2026-11-30T16:22:34Z | 2026-11-30T16:23:56Z | 2026-11-30T16:23:56Z |

[無 WebGL 瀏覽器回歸](../../experiments/verify-fallback.mjs)核對橋況、提示與終點。

[里程碑 PR #1178](https://github.com/fallrising/newclear/pull/1178) 已於 CI 通過後合併，主線程式及測試與驗證版本一致。

## T-0021　第一關驗收素材回讀

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | Opus 審查，重跑預設 3D 鍵盤驗收並核對素材 | AC-1/2；AC-3/4 延期 | done | 2026-11-30T16:27:12Z | 2026-11-30T16:29:48Z | 2026-11-30T16:29:48Z |

[版本與錄影](../../evidence/3d/README.md)。固定標竿雜湊相符。恢復真人美術評審時，先提供無標註、亂序的三階段圖；當前模型審查不計入兩份人審。

[審查及驗收素材 PR #1182](https://github.com/fallrising/newclear/pull/1182) 已通過 CI 並合併，主線素材與測試版本一致。

## T-0022　東岸燈塔鐘聲

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 3D 過關可選單次鐘聲，驗證預設靜音、切換、重玩與音訊不可用時通關 | AC-2，可選音效 | done | 2026-11-30T16:28:37Z | 2026-11-30T16:36:01Z | 2026-11-30T16:36:01Z |

[程式與驗證 PR #1187](https://github.com/fallrising/newclear/pull/1187) 已合併。[產品決策、試聽與通關驗證](../../SUCCESS.md#東岸燈塔鐘聲)

## T-0024　採木後的斧削木片

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 採木後核對樹樁附近的木片、重置前後的畫面及通關 | AC-2，AC-4 試拍 | done | 2026-11-30T16:49:35Z | 2026-11-30T16:58:06Z | 2026-11-30T16:58:06Z |

[里程碑 PR #1194](https://github.com/fallrising/newclear/pull/1194) 已合併。[兩版實拍及預設採用裸樹樁的決策](../../evidence/woodchips/README.md)

## T-0023　引航靠岸至壓艙出航

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 自第一關兩入口通往第二關，依 Opus 設計與 Neon 美術完成第三關 | 渡船靠岸與出航 | done | 2026-11-30T16:51:00Z | 2026-11-30T16:56:41Z | 2026-11-30T16:56:41Z |

[第三關設計、模型分工及實拍](../ballast.md)。在元件目錄執行 `node experiments/verify-voyage.mjs`（Playwright 及 CHROME 設定同 verify.mjs）。Chromium 159 驗過兩個第一關入口、點錯燈後修正、進港中重置、三箱偏載後搬回平衡、左右鏡像解及退箱中重置。第一關三項規則與無 WebGL 流程也通過。

[可玩關卡 PR #1193](https://github.com/fallrising/newclear/pull/1193) 已通過 CI 並合併，主線程式與實拍已回讀。

## T-0024　第三關偏載方向

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 對齊重側吃水、水花與訊息，驗證輕側退箱 | 壓艙偏載方向 | done | 2026-11-30T16:58:05Z | 2026-11-30T17:00:37Z | 2026-11-30T17:00:37Z |

[偏載實拍與設計](../ballast.md)。以左右鏡像三比一裝貨、最後一箱放在輕側，核對訊息、SVG 水花、退箱與後續可操作狀態。

[里程碑 PR #1198](https://github.com/fallrising/newclear/pull/1198) 通過 CI 後合併，主線程式、測試與實拍已核對。

## T-0025　第三關即時吃水讀數

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 文字顯示兩艙吃水，驗證搬運、退箱、出航及重置 | 壓艙回饋 | done | 2026-11-30T17:04:37Z | 2026-11-30T17:07:22Z | 2026-11-30T17:07:22Z |

[程式 PR #1202](https://github.com/fallrising/newclear/pull/1202) 已合併。[決策、實拍與瀏覽器驗證](../../SUCCESS.md#第三關即時吃水讀數)

## T-0026　退箱靠岸落點

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 退箱動畫末幀對齊碼頭貨箱 | 退箱靠岸落點 | done | 2026-11-30T17:05:35Z | 2026-11-30T17:15:44Z | 2026-11-30T17:15:44Z |

[三關瀏覽器測試](../../experiments/verify-voyage.mjs)取退箱末幀與到岸後的兩個箱角，逐座標比對，容許誤差小於一個 CSS 像素。

[里程碑 PR #1203](https://github.com/fallrising/newclear/pull/1203) 已合併，已核對主線程式與[起滑實拍](../../evidence/voyage/slip-start.png)。

## T-0027　第二關登船操作

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 靠岸後以鍵盤、操作鈕或連結登船，驗證按住及重置 | 登船操作 | done | 2026-11-30T17:10:33Z | 2026-11-30T17:14:01Z | 2026-11-30T17:14:01Z |

[里程碑 PR #1206](https://github.com/fallrising/newclear/pull/1206) 已合併。[決策、靠岸實拍及瀏覽器驗證](../../SUCCESS.md#第二關登船操作)

## T-0028　第三關搬放提示

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 依手持物及貨位顯示互動，驗證兩種輸入及窄螢幕 | 第三關搬放提示 | done | 2026-11-30T17:21:00Z | 2026-11-30T17:24:15Z | 2026-11-30T17:24:15Z |

[里程碑 PR #1212](https://github.com/fallrising/newclear/pull/1212) 通過 CI 後合併，已核對主線程式、測試及[手機實拍](../../evidence/voyage/cargo-action-mobile.png)。

## T-0029　第二關跳板辨識度

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 加強船岸之間的跳板輪廓，比較兩種手機寬度實拍與重置狀態 | 跳板辨識度 | done | 2026-11-30T17:19:54Z | 2026-11-30T17:28:51Z | 2026-11-30T17:28:51Z |

[里程碑 PR #1214](https://github.com/fallrising/newclear/pull/1214) 已合併。[兩輪美術決策與手機實拍](../../SUCCESS.md#第二關跳板辨識度)

## T-0030　點塔後前往碼頭

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 核對兩個第一關入口的進港操作與重玩 | 點塔後前往碼頭 | done | 2026-11-30T17:28:13Z | 2026-11-30T17:32:11Z | 2026-11-30T17:32:11Z |

[里程碑 PR #1217](https://github.com/fallrising/newclear/pull/1217) 通過 CI 後合併，已回讀主線程式、測試與[點塔實拍](../../evidence/voyage/beacon-exit.png)。

## T-0031　引航燈的船夫台詞

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 讓船夫回應進港與靠岸，重玩恢復引航請託 | 船夫台詞 | done | 2026-11-30T17:32:52Z | 2026-11-30T17:38:56Z | 2026-11-30T17:38:56Z |

[里程碑 PR #1222](https://github.com/fallrising/newclear/pull/1222) 已合併。[台詞決策、手機實拍與回歸測試](../../SUCCESS.md#引航燈的船夫台詞)

## T-0032　壓艙出航前收板

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 配平後先抬跳板再離岸，驗證支點、重置與減少動態 | 壓艙出航前收板 | done | 2026-11-30T17:44:43Z | 2026-11-30T17:48:54Z | 2026-11-30T17:48:54Z |

[里程碑 PR #1226](https://github.com/fallrising/newclear/pull/1226) 通過 CI 後合併，已核對主線程式、測試與[出航實拍](../../evidence/voyage/castoff-mobile.png)。

## T-0033　壓艙出航汽笛

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 玩家啟用後在平衡出航時鳴笛一次，驗證靜音、取消與無音訊通關 | 出航汽笛 | done | 2026-11-30T17:43:20Z | 2026-11-30T17:52:08Z | 2026-11-30T17:52:08Z |

[里程碑 PR #1227](https://github.com/fallrising/newclear/pull/1227) 已合併。Opus 回讀收板後的 320px 畫面並通過驗收。[音色決策、出航錄音與實拍](../../SUCCESS.md#壓艙出航汽笛)

## T-0034　壓艙貨位抵達回饋

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 到站提示對應實際箱數和手上的貨，邊界不覆寫操作結果 | 貨位回饋 | done | 2026-11-30T17:55:43Z | 2026-11-30T18:00:41Z | 2026-11-30T18:00:41Z |

[里程碑 PR #1234](https://github.com/fallrising/newclear/pull/1234) 已合併。[貨位提示決策、手機實拍及瀏覽器測試](../../SUCCESS.md#壓艙貨位抵達回饋)

## T-0035　第四關過礁

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 從平衡出航進入三渡過礁，以鍵盤與觸控讀流換線、重試與靠岸 | 第四關過礁 | done | 2026-11-30T18:04:03Z | 2026-11-30T18:13:13Z | 2026-11-30T18:13:13Z |

[里程碑 PR #1238](https://github.com/fallrising/newclear/pull/1238) 已合併。Opus 5.5 看過定稿截圖並接受。下一項是第三、四關的初見試玩，依玩家選線與失誤後的修正決定打磨項目。[設計、實拍與試玩重點](../reef.md)

## T-0036　三關候選版與方向審查

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 固定三關版本重跑並整理真人驗收與停止條件 | 三關候選版與方向審查 | done | 2026-11-30T17:58:08Z | 2026-11-30T18:16:20Z | 2026-11-30T18:16:20Z |

[候選交接 PR #1241](https://github.com/fallrising/newclear/pull/1241) 已合併。[固定版本、驗證與兩項延期的真人驗收](../candidate.md)。

## T-0037　第三、四關初見試玩包

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 交付固定版本玩家包與主持人記錄表，驗證離線接關和可重建性 | 初見試玩包 | done | 2026-11-30T18:22:22Z | 2026-11-30T18:29:12Z | 2026-11-30T18:29:12Z |

[試玩包 PR #1249](https://github.com/fallrising/newclear/pull/1249) 已合併。下一步用[主持人觀察表](../ballast-reef-playtest.md)記錄 3–5 場初見試玩，再依玩家實際卡住的線索安排打磨。

## T-0038　霧港後半航程

第五至第十關分別以獨立 PR 交付。驗收各關入口、錯誤回饋、鍵盤及畫面操作、重置與通關接續。

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 5 | 潮閘 | 等水位開閘、關閘互鎖 | done | 2026-11-30T18:32:00Z | 2026-11-30T18:41:33Z | 2026-11-30T18:41:33Z |
| 6 | 霧鐘 | 可視鐘訊與原譜重試 | done | 2026-11-30T18:32:00Z | 2026-11-30T18:43:23Z | 2026-11-30T18:43:23Z |
| 7 | 吊橋 | 配重吊運與對槽落梁 | done | 2026-11-30T18:32:00Z | 2026-11-30T18:44:26Z | 2026-11-30T18:44:26Z |
| 8 | 風帆 | 看風選舷與縮放帆 | done | 2026-11-30T18:32:00Z | 2026-11-30T18:45:07Z | 2026-11-30T18:45:07Z |
| 9 | 鏡室 | 沿實際反射光路對準接光筒 | done | 2026-11-30T18:32:00Z | 2026-11-30T18:45:52Z | 2026-11-30T18:45:52Z |
| 10 | 歸燈 | 引船入港、結局及重返起點 | done26-11-30T18:47:55Z | 2026-11-30T18:47:55Z |

[第五關 PR #1254](https://github.com/fallrising/newclear/pull/1254) 已合併。

[第六關 PR #1255](https://github.com/fallrising/newclear/pull/1255) 已合併。

[第七關 PR #1256](https://github.com/fallrising/newclear/pull/1256) 已合併。

[第八關 PR #1257](https://github.com/fallrising/newclear/pull/1257) 已合併。

[第九關 PR #1258](https://github.com/fallrising/newclear/pull/1258) 已合併。

[第十關 PR #1259](https://github.com/fallrising/newclear/pull/1259) 已合併。[十關離線遊戲、實拍與逐關決策](../fog-harbour.md)。

## T-0039　第一關木料抉擇

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 打通鋪橋與撐渡兩條路，實機比較並審查 | 一根木頭，兩條渡河路 | done | 2026-11-30T18:36:00Z | 2026-11-30T18:57:42Z | 2026-11-30T18:57:42Z |

[第一關雙路線 PR #1262](https://github.com/fallrising/newclear/pull/1262) 已合併。十關包重建與主線回讀的 SHA-256 相同。兩條路線錄影、手機鏡位與真人待驗項目見[交接紀錄](../../evidence/log-choice/README.md)。

## T-0040　魚印引航

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 第一關救船改走南水道，辨認魚印並接續登船 | 魚印引航 | done | 2026-12-01T02:47:48Z | 2026-12-01T02:54:06Z | 2026-12-01T02:54:06Z |

[魚印引航 PR #1264](https://github.com/fallrising/newclear/pull/1264) 已合併。十關包重建、GitHub 下載與 main 回讀的雜湊一致。[實拍與驗證紀錄](../ferry-lights.md#第一關選擇延續到泊位)

## T-0041　鏡室桌面選鏡與鏡牌

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 手指或滑鼠直接選鏡，分開鏡名、光路與落點 | 鏡室窄螢幕可讀性 | done | 2026-12-01T02:50:00Z | 2026-12-01T02:59:34Z | 2026-12-01T02:59:34Z |

[鏡室 PR #1267](https://github.com/fallrising/newclear/pull/1267) 已合併。[手機實拍與設計決策](../fog-harbour.md)。

## T-0042　南泊位的回程貨

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 帶南泊位來向登船，重配回程貨並驗證兩解、退箱與接關 | 南泊位的回程貨 | done | 2026-12-01T03:49:16Z | 2026-12-01T03:57:03Z | 2026-12-01T03:57:03Z |

[玩法 PR #1271](https://github.com/fallrising/newclear/pull/1271) 已合併。GitHub 下載、主線回讀與瀏覽器測試使用的十關包 SHA-256 一致。[配艙決策與驗證](../ballast.md) · [手機實拍](../../evidence/south-cargo/mobile.png)。

## T-0043　吊橋合龍

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 看見橋段逐一接合，讓守橋人把工具送過橋 | 吊橋合龍 | done | 2026-12-01T03:49:34Z | 2026-12-01T04:00:22Z | 2026-12-01T04:00:22Z |

[吊橋合龍 PR #1273](https://github.com/fallrising/newclear/pull/1273) 已合併。[手機實拍與設計決策](../fog-harbour.md)。

## T-0044　南泊位初見試玩

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 從玩家包的單一入口觀察南泊位登船、配艙與過礁 | 南泊位試玩包 | done | 2026-12-01T06:17:19Z | 2026-12-01T06:22:47Z | 2026-12-01T06:22:47Z |

[南泊位試玩包 PR #1278](https://github.com/fallrising/newclear/pull/1278) 已合併。[主持人觀察表與重跑](../south-first-play.md)。

## T-0045　礁外的鈴船

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 操舵、靠近求救者、選擇是否拖船過礁，讓下一道閘回應選擇 | 礁外救援 | done | 2026-12-01T06:57:29Z | 2026-12-01T07:18:37Z | 2026-12-01T07:18:37Z |

[礁外救援 PR #1285](https://github.com/fallrising/newclear/pull/1285) 已合併。[劇情決策與實機錄影](../reef.md#斷纜灣)。
