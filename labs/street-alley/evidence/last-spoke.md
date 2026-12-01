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

以獨立目錄做 lockfile 離線乾淨安裝，Node 24.18.0、npm 11.16.0，四份既有測試與 Vite production build 通過。Chromium 雙路、連續錄影、首玩時長與候選審查以本 PR 最終紀錄為準。未進行真人試玩。
