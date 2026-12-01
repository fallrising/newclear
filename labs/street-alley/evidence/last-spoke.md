# 末班修車舖

基線 main `30372280b644b307e0060a981606f8b11a890d4c`。[正式建置舊出生點](last-spoke-before.png)正對夜市招牌和鐵門，黃色包裹藏在後院。這次只做獨立入口，原本四關保留作內部對照。

## 場景提案與驗收

出生眼高 1.65 公尺。從打烊的雨具行隔著傘緣看出去，掛架上的滴水、收攏的長柄傘與濕腳印交代玩家站在哪裡。對街斜前方只有一處仍亮著工作燈，半開捲門下，穿圍裙的師傅招手，旁邊架上一台缺前輪的車。以手推一枚車輪出店，跨過排水溝往暖門走。

轉角一隻以空心銅鈴為身體、摺紙翅膀為輪廓的「聽雨蛾」甦醒。它循露天下滾動的聲音撲過來。玩家可在帆布簷下收住輪子，目送它追滴水聲遠去；也可進仍開的洗衣店，穿過兩台翻滾的機器，以洗衣聲掩護從側門帶出輪子。兩路以蛾的去向、聲場及車輪回饋區分。玩家將輪子送上前叉，師傅旋緊、轉輪並收工。受驚可以退回簷下再走，結束後可立即重試。

驗收以初見探索 60–90 秒為目標，熟手可快走。保留無 HUD 首幀、獨立觀察原話、未剪接實機、正式產物鍵鼠雙路與重試、裝置及幀時間；秒數與初見誤判照錄。真人試玩延後。

## 參考與授權

- [Dormant Memories](https://www.smallfly.com/dormant_memories/) 的捕捉巷道保留建物間的尺度與用途痕跡。借鏡門檻、落水管和局部乾濕變化。[作者與渲染流程](https://worldlabs.ai/labs/showcase/dormant-memories)
- [Bruno Simon](https://bruno-simon.com/) 用能動的車介紹操作。本案把第一個可操作的車輪一路帶到修理架。[作品原始碼](https://github.com/brunosimon/folio-2025)
- [Sketchbook](https://github.com/swift502/Sketchbook) 將角色比例與可碰撞場景結合。此處走道、門與工作檯依公尺建構，碰撞代理獨立。
- 場景模型、紋理和音效在本目錄以程式生成；參考作品的素材、錄音與程式碼均未匯入。沿用 lockfile 內的 Three.js（MIT）。

分工依 kernel `62d4ec192c892c67c8e9211240b7530e7a5e80eb` 之 `agents/cli-workers/skills/cli-team/SKILL.md` 與 `references/owner-routing-prompt.md`。主控實作與整合。Neon 審提案及畫面（單次 120 秒，至多四次），Claude Code 審候選 diff 與驗收（單次 240 秒，至多兩次）。均為 leaf，只讀，無子分派。已有直接參考，略過 Grok。Cursor 可執行，Pi 不在 PATH，開發不另分派。

## 美術審查與首見原答

Neon 在提案階段建議以左側傘骨和鉤柄框景，讓路面的局部暖色沿斜線接到門內的空前叉。主控採用這個構圖，在兩側關門的商店之間留住唯一可走進的暖工作間。近門的落水聲與洗衣機滾筒各自吸引銅鈴。

兩次獨立 Neon 對話均只收到一張 960×540、正常玩家眼高的 Chromium 圖；執行紀錄均有讀取 PNG。首次回應中的困惑促成第二版櫃檯、收銀機、標價牌與門檻。下列原答僅將本機圖片引用改為相對連結。

[第一版實機](last-spoke-first.png)

> I seem to be emerging from under a covered awning beside hanging umbrellas, though I cannot tell whether a shop, stall, or walkway is behind me. Across the wet street, the intended destination is clearly "San Ho Cycle Works": neighboring shutters are closed, while its open bay is warmly lit, framed by posts, and shows a waving person beside a bike missing its front wheel. First, I would cross to approach the waving shopkeeper, though without UI cues I am unsure how movement or interaction works.

[增設櫃檯後的同一鏡位](last-spoke-counter.png)

> In [counter.png](last-spoke-counter.png), you emerged from **合記雨具 (Rain Goods)**, cued by the awning, sign, umbrella rack, and register counter. You would cross the wet street to **三合車行 (San Ho Cycle Works)**: the lone warmly lit, open shop between shuttered neighbors, where a mechanic waves beside a bike missing its front wheel.
>
> **First action:** Step past the counter and cross to the mechanic.
>
> **Ambiguities:** Your role at Rain Goods (owner/visitor), whether the register or umbrella tag is interactive, and the right stall's purpose.

## 路線與狀態

正常移動會帶動輪圈。蛾展翅後，直接滾過它面前會被撥掉車輪，玩家可回到車輪旁扶起。簷下握住輪圈，蛾會離開乾地轉向雨鏈。走洗衣所可拉動啟動環，洗衣聲掩護玩家從另一扇門出去；中途原路退出會再度引來蛾。到前叉旁按 E 把輪軸掛上，師傅檢查旋轉的前輪後收工。

## 本輪技術與體驗狀態

以獨立目錄做 lockfile 離線乾淨安裝，Node 24.18.0、npm 11.16.0，四份既有測試與 Vite production build 通過。正式產物的路線、逐幀時長與體驗觀察見下方。未進行真人試玩。

## 連續盲玩與修訂

所有視覺玩家只收實機畫面、基本操作及聲音可用性說明。沒有地圖、正解、程式碼或遊戲狀態探針。玩家自己決定每一個按鍵。技術回歸另用已知路線。

- 首位玩家的[實際首幀](last-spoke-lock-error.png)朝向左上。原答：「我像站在騎樓屋簷下，仰頭看到『合記雨具』的綠色招牌，下方有紅、藍兩把撐開的傘和一整排彩色收傘，背面是拉下的鐵門。沒有看見任務字或人。我想先看攤位下緣，有沒有店員、價牌或能拿的傘；第一步會低頭。」轉頭後找到招手的人，抵達空前叉按了兩次 E，之後才折返找輪。十張畫面，未完成。修正取得滑鼠鎖定時的重置位移，並讓失手的輪子劃弧彈回、蛾守在輪上、鈴聲隨玩家朝向定位。
- 第二位的首見原答：「我好像是從合記雨具的騎樓走出來的。對街一排鐵門只有單車行亮燈，門口還站著人，我會先過去找他。」首次轉頭反而被蛾遮住視線，抵達車行才察覺輪子遺落。看空前叉、折返撿輪、讓鈴蛾偏向落水管，最後裝輪收工。軟體渲染的 headless shell 中斷；以完整 Chromium 重播該玩家既有三個按鍵決定，再將操作交回同一位玩家。恢復場次首幀至完成約 87 秒，模型讀圖時模擬暫停，不能當成正常時鐘的初玩成績。
- 完整 Chromium 與 headless shell 在此機器取得 pointer lock 後幀時間差異很大。新預覽的回歸與錄影明確使用完整 Chromium。以 `npm run verify:spoke` 重跑，透過瀏覽器鍵盤測丟輪、空前叉、扶起、簷下收輪、洗衣所原路退出再進入、兩路裝輪、音效切換、Esc、勝後重試及自然停步。

## 候選審查

Claude Code 以 `claude-opus-5-5` 審實際 diff、舊入口、控制與存檔、音效、建置相依、測試及當時驗收狀態。初判 REWORK。已改用相機朝向計左右聲道，讓收工音播完，蛾的高度平順改變，滑鼠鎖定錯誤可恢復，靠牆時引導輪縮回，並補空前叉、洗衣所退出、音效切換等瀏覽器斷言。第一次 headless shell 技術測試在空的到達提示失敗；另一次暫停測試讀到仍是 playing 的畫面，已改為核對原生鎖定和 UI 都完成轉移。

Neon 最後看過[出生](last-spoke-start.png)、[蛾](last-spoke-moth.png)、洗衣所及[交輪畫面](last-spoke-arrival.png)。辨識出雨具行、打烊的米行、洗衣所和營業中的車行，並指出洗衣所入口的蛾翼遮擋了部分視線。已把洗衣所外的停靠點往街中央移。

## 最終實機與時間

[未剪接的玩家錄影](last-spoke-live.webm)保留正常時鐘、整個瀏覽器遊戲畫面以及實際遊戲的立體聲。開頭是瀏覽器已取得鎖定後等待觀察者接手，約 00:26 第一次出門，01:53 出現完成結果。錄影 115.76 秒。從鎖定到完成 111.49 秒，從第一個自主操作決定到完成約 **87.60 秒**。模型看圖與決定期間遊戲照常運作。這是一次視覺模型試玩，無法推估真人的典型時長。

最後一位首見者的原答：「第一眼我站在『合記雨具』的騎樓下，畫面下方露出半個車輪。對街亮著的『三合車行』有師傅和腳踏車，我就往那裡走。」第一次想從右邊繞過蛾，輪子被撥走，仍先往車行。空前叉讓它回頭，第一次撿取距離太遠，靠近後扶起、握住輪圈、等蛾移向落水管，回到店內裝輪。共 15 次自主決定。[逐步輸入、原始意圖及最終計時](last-spoke-inputs.json)

前一場正常時鐘測試在 40 步、308 秒停止：玩家會找輪子，但在露天扶起後，站著思考時反覆失手。改為輪子移動才累積暴露，輪子會落回乾地，站在簷下自然安靜也能使蛾離去。修改後一位新玩家用了 19 個決定、約 138 秒才裝好。最後再把簷口向外伸約半公尺，讓蛾在門檻現身，給玩家實際停腳觀察的地方。沒有為了湊時長改動行走速度。

[無 HUD 出生畫面](last-spoke-start.png)；[相遇](last-spoke-moth.png)；[洗衣所側門](last-spoke-laundry.png)；[交輪](last-spoke-arrival.png)。另有[已知路線的有聲 WebGL 實機](last-spoke-walk.webm)，13.99 秒，以正常時鐘鍵盤輸入連續錄製。熟手可直接穿越。兩段 WebM 皆以 Chromium 回讀確認 640×360，音訊峰值分別約 0.102、0.029。以封裝複製保留連續影音流，未剪接或改速。

## 建置與驗證紀錄

- Linux x86_64、AMD EPYC-Milan、Node 24.18.0、npm 11.16.0，正式產物用 Chromium 159.0.8154.6，ANGLE Vulkan SwiftShader 軟體渲染；未測實體 GPU、手機或真人。
- 從空的相依目錄執行 `npm ci --offline --no-audit --no-fund && npm test && npm run build`，使用 lockfile 和本機套件快取。Vite 8.4.0 成功；Three.js 共用 chunk 超過 500 kB 的建議訊息仍在。以根 CI 的 Node 24、Playwright 完整 Chromium 開啟 Vite preview 的正式檔。
- `npm run verify:spoke` 通過。驗證全程只送玩家能做的鍵盤操作，讀取可見互動提示、面板及原生 pointer lock。兩種結果各自完成並重開；另驗露天失手、空前叉、取回、靜音切換、Esc 暫停與恢復、洗衣所折返會再引來蛾、簷下不按 E 等候也能脫身。
- 640×360 已知路線有聲錄影期間取 75 個動畫幀間隔，中位 116.6 ms，p95 150.0 ms。當時同機也執行盲玩錄影；這是軟體渲染負載下的量測。玩家移動到結束的 87.6 秒來自另一段自主遊玩錄影。
- 相依與來源基線包含 newclear 根 README、AGENTS、labs/street-alley 下的規約、README、SUCCESS、MILESTONES、PLAYTEST、ART、舊實作與正式建置回歸，以及 docs/proposals/street-alley 的 SDD／技術設計／調研，皆見本頁開頭的 main SHA。2026-12-01 UTC 回讀參考站。repo 根必要檢查為 `python3 scripts/check_indexes.py`（依 CI 安裝 opencc-python-reimplemented 0.1.7）與 `git diff --cached --check`。

錄影、截圖與幀時間對應程式提交 `cc662bc1874d7d5d1872d3c8520399c342cf4ec4`。其後僅將乾區西界限制在實體帆布簷內；程式候選 `672eef03024651770fc75c1a34526f95f9d52d2b` 以全新 git archive 重建並完整通過雙路回歸。上述兩次早期構圖審查、舊版圖與失敗首幀各自屬於文中標示的階段。

Claude Code 在最後程式候選複審給出 **ACCEPT**，六個先前意見已處理。仍有固定按鍵時長使回歸對移速／碰撞調整較敏感的低風險。審查同意在最新 CI 通過後合併獨立預覽；一般初見玩家能否在 60–90 秒內完成，以及是否願意重玩，仍待真人觀察。這次為 owner 直接交辦，進度在 MILESTONES、SUCCESS 和單一里程碑 PR 追蹤。
