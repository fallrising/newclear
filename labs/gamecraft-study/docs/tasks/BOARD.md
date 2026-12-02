# 任務板

## T-1302 — 建立 Cinderwatch 研究與場景模板基線

[Issue #1302](https://github.com/fallrising/newclear/issues/1302)；owner 直接交辦。這一輪只交 AC-01／02；AC-03／04 是原型候選，待另行授權。來源基準為 `fallrising/newclear@5d1f95012571f205ef5c0a566ff7ed56632a78a5`，`agent/cinderwatch-study` 只改 `labs/gamecraft-study/` 與根導航／inventory／產生的索引。

本次主控直接整理，沒有產品程式或新畫面實作，未派工。依 `fallrising/kernel@5be3bff146e455506bef9ca2ae10ab840aaa1504` 的 `agents/cli-workers/skills/cli-team/SKILL.md` 與 `agents/cli-workers/skills/cli-team/references/owner-routing-prompt.md`。共用[交付契約](https://github.com/fallrising/desk/blob/09aa008a66383c0326f08f9b1cc699e4b07afcf7/docs/delivery-and-handoff.md)。

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
|---|---|---|---|---|---|---|
| T-1302-01 | 固定上游、重建、瀏覽器 smoke 與邊界紀錄 | AC-01 | done | 2026-12-01T13:54:50Z | 2026-12-01T14:00:41Z | 2026-12-01T14:00:41Z |
| T-1302-02 | 建立 lab、場景模板與可驗收的原創實例設計 | AC-02 | done | 2026-12-01T13:54:50Z | 2026-12-01T14:00:41Z | 2026-12-01T14:00:41Z |
| T-1302-03 | 石渡鎮的 Godot 接手／命中／重播 | AC-03 | done | 2026-12-01T18:13:26Z | 2026-12-01T18:19:52Z | 2026-12-01T18:19:52Z |
| T-1302-04 | 網頁與 Godot 真正讀取同一圖集及標記 | AC-04 | done | 2026-12-01T18:29:36Z | 2026-12-01T18:35:17Z | 2026-12-01T18:35:17Z |

[PR #1305](https://github.com/fallrising/newclear/pull/1305) 的 [Project success CI](https://github.com/fallrising/newclear/actions/runs/46662425734) 與 [llms 導航檢查](https://github.com/fallrising/newclear/actions/runs/46662425897) 均通過，合併為 `ed838923c76efe4a22eb49f59a1006430f5533ee`，已回讀 `main`。只結案研究基線；未交付第一方遊戲。

Owner 另交辦續作 AC-03。主控負責原型與實際引擎驗收，程式候選給 Claude Code 獨立審查；沿用上列 cli-team prompt 路徑及固定 SHA。基準 `fallrising/newclear@98defb4db873be286f0862af297c92b04fabc4df`，分支 `agent/gamecraft-stoneford`，寫入限 lab（若入口狀態變更才更新根導航）。

[PR #1310](https://github.com/fallrising/newclear/pull/1310) 已通過 [Project success CI](https://github.com/fallrising/newclear/actions/runs/46713356705)、[導航 CI](https://github.com/fallrising/newclear/actions/runs/46713356773) 與獨立程式審查，合併為 `c6fc67cbedda1e0f742ac12de5e012994098b3dc`，已回讀 `main`。只結案本機原型 AC-03；AC-04、實機聽感與真人試玩未結案。

Owner 續作 AC-04：基準 `fallrising/newclear@1c93d8f81b579f518d24795f3467903c01d98ec7`，分支 `agent/gamecraft-stoneford-web`，只改本 lab 與必要根導航。主控實作，Claude Code 程式審查；沿用上列 `owner-routing-prompt.md` 路徑與固定 SHA。

[PR #1313](https://github.com/fallrising/newclear/pull/1313) 通過[契約](https://github.com/fallrising/newclear/actions/runs/46716416501)及[導航 CI](https://github.com/fallrising/newclear/actions/runs/46716417209)、獨立審查及[兩端 runtime 實測](../portable-content.md)，合併為 `ea163683759505e27f97936eeeacd5540a31ab41`，已回讀 `main`。無公開部署或 Godot Web 匯出。

## T-1315

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1315-05 | 靜態素材、路線草圖與夜景樣板 | AC-05 | done | 2026-12-01T18:38:12Z | 2026-12-01T18:45:14Z | 2026-12-01T18:45:14Z |

基準 `fallrising/newclear@8e5b7113f6fd76dcea51a7417f61d9eb59fa4de3`。沿用上列 cli-team 路由 prompt 與固定 SHA；主控製作，視覺候選走 agy / gemini-4-neon-high，不替換產品審查角色。

[PR #1316](https://github.com/fallrising/newclear/pull/1316) 通過[契約 CI](https://github.com/fallrising/newclear/actions/runs/46718328201)、可重建驗證與視覺複審，合併為 `c187b4eafed605ef6d51a70bbd37bea9ca5a9938`，已回讀 `main`。只結案靜態提案；動畫、正式地圖與引擎實裝不在本批。

## T-1319

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1319-06 | Godot 場內美術切換與原生驗證 | AC-06 | done | 2026-12-01T18:47:47Z | 2026-12-01T18:51:20Z | 2026-12-01T18:51:20Z |

基準 `fallrising/newclear@371a8ae47a413ffd1ffccc0cb92ff8322187a636`。沿用上列 cli-team prompt 與固定 SHA，主控實作，Claude Code 局部程式審查；agy / gemini-4-neon-high 實際看原生對照與動畫優先序。

[PR #1320](https://github.com/fallrising/newclear/pull/1320) 通過[契約 CI](https://github.com/fallrising/newclear/actions/runs/46719506702)、程式與視覺審查以及[原生 A/B 與行為回歸](../art-pass.md)，合併為 `5b6a11ad113ec3a01259e59c4b9d81dbcc1c5f6f`，已回讀 `main`。僅完成靜態美術整合，動畫未做。

## T-1326

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1326-07 | 法師施法、史萊姆受擊與守衛動態 | AC-07 | done | 2026-12-01T19:10:54Z | 2026-12-01T19:17:40Z | 2026-12-01T19:17:40Z |

基準 `fallrising/newclear@8755710269501b2ae41d4d0d6257843726af32b7`。沿用上列 cli-team prompt 與固定 SHA；主控實作與驗證；Claude Code 獨立程式審查，agy / gemini-4-neon-high 檢視原生動畫畫面。

[PR #1327](https://github.com/fallrising/newclear/pull/1327) 通過[契約 CI](https://github.com/fallrising/newclear/actions/runs/46724569749)、兩種獨立審查與[原生動畫實測／回歸](../motion.md)，合併為 `7960987bd7f8bf8d31a9880e1642b391192a542b`，已回讀 `main`。只結案單幕動態回饋，未交新規則、關卡或 Web 動畫。

## T-1329

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1329-08 | 石渡鎮至溪谷森林可玩路段 | AC-08 | done | 2026-12-01T19:19:25Z | 2026-12-01T19:27:09Z | 2026-12-01T19:27:09Z |

基準 `fallrising/newclear@cbcd544dc60a01c8e9bf66384f56d4927b870b03`。沿用上列 cli-team 路由與固定 SHA；主控製作與執行，Claude Code 程式審查，agy / gemini-4-neon-high 看實際畫面與路線辨識。

[PR #1330](https://github.com/fallrising/newclear/pull/1330) 通過[契約 CI](https://github.com/fallrising/newclear/actions/runs/46726381200)、獨立審查與[原生去回、固定驗證和回歸](../creek.md)，合併為 `3c271c2da63a2fa933d8a10304974d4bcdd6b66d`、已回讀 `main`。只結案溪谷路段，沒有第三區、發版或部署。

## T-1332

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1332-09 | 〈溪林失蹤者〉可玩章節 | AC-09 | done | 2026-12-01T19:31:16Z | 2026-12-01T19:39:10Z | 2026-12-01T19:39:10Z |

基準 `fallrising/newclear@161e22e57fab1bec890623afc52c9128e581c3ea`。沿用上列 cli-team 路由與固定 SHA；主控實作，Claude Code 審查玩法與狀態，agy / gemini-4-neon-high 審查實際畫面。未招募真人，不以模型審查取代盲測。

[PR #1335](https://github.com/fallrising/newclear/pull/1335) 通過[契約 CI](https://github.com/fallrising/newclear/actions/runs/46728659346)、[導航 CI](https://github.com/fallrising/newclear/actions/runs/46728659561) 與[原生雙路驗收、回歸和獨立審查](../missing-scout.md)，合併為 `5ade9dd9ab047fd69b772d1279554a725005f656` 並回讀 `main`。本列結案的是可交真人盲測的章節，不是好玩度或整個冒險驗收。下一步按試玩停線規則，不擴圖。

## T-1339

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1339-10 | 無編輯器的 Linux 盲測包與驗證 | AC-10 | done | 2026-12-01T19:42:33Z | 2026-12-01T19:48:37Z | 2026-12-01T19:48:37Z |

基準 `fallrising/newclear@f9f85be807320c2dfb448d4ebd8258257d12a258`。沿用上列 cli-team 路由與固定 SHA；主控產製與驗證，Claude Code 審查打包與測試交付。沒有新畫面或玩法，不重開美術審查。

[PR #1342](https://github.com/fallrising/newclear/pull/1342) 通過[契約 CI](https://github.com/fallrising/newclear/actions/runs/46730458724)、獨立審查與[實際解壓版離線雙路測試](../../playtest/README.md)，合併為 `f9a05a2ce21a6d018564b5783e6cebde37890a3a` 並回讀 `main`。ZIP 不入 Git、不發布公開 release；未有真人盲測結果，仍不擴內容。

## T-1346

| ID | 任務 | 對應 AC | 狀態 | start | end | last_activity |
| --- | --- | --- | --- | --- | --- | --- |
| T-1346-11 | macOS Universal 交叉匯出與操作交接 | AC-11 | done | 2026-12-02T03:11:01Z | 2026-12-02T03:17:29Z | 2026-12-02T03:17:29Z |

基準 `fallrising/newclear@58ef13f465682ac47dad1a3b1e3a2e96252afd53`。沿用上列 cli-team 路由與固定 SHA；主控匯出與驗證，Claude Code 程式審查。沒有 Mac 主機，不代稱原生實跑或真人驗收。

[PR #1347](https://github.com/fallrising/newclear/pull/1347) 通過[契約 CI](https://github.com/fallrising/newclear/actions/runs/46801422652)、獨立程式複審及[交叉匯出／封裝驗證](../../playtest/README.md)，合併為 `10f0b93c7d1855647dd670e3b6eba2079790bb52` 並回讀 `main`。Mac 首啟與真人盲測是後續驗證，不是本列已通過的證據。
