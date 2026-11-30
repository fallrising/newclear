## T-0001

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | Given 斷橋 When 嘗試渡河 Then 保持西岸座標 | AC-1 | done | 2026-11-30T06:19:43Z | 2026-11-30T06:56:55Z | 2026-11-30T06:56:55Z |
| 2 | Given 新局 When 採木修橋抵達燈塔並重玩 Then 過關後還原 | AC-2 | done | 2026-11-30T06:19:43Z | 2026-11-30T06:56:55Z | 2026-11-30T06:56:55Z |
| 3 | 初見者無提示試玩（owner 延期，待恢復） | AC-3 | todo | — | — | — |
| 4 | 航標石塔與逐板施工已重拍，兩份獨立人審由 owner 延期 | AC-4 | todo | 2026-11-30T06:42:00Z | — | 2026-11-30T07:15:58Z |
| 5 | 後續調整霧渡口的美術風格，強化渡口本身的視覺辨識度 | AC-4 | todo | — | — | — |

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

## T-0004　中央橋板材質試用

| ID | 任務 | AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| 1 | 同鏡位比較一塊橋板、驗證通關與重置 | AC-1/2，AC-4 試拍 | in_progress | 2026-11-30T12:02:50Z | — | 2026-11-30T12:02:50Z |

[固定鏡位實拍](../../evidence/plank-trial/comparison.png)及[逐像素比對](../../evidence/plank-trial/result.json)已完成。試用入口使用 plank=glyph。
