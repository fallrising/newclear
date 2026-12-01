---
project: labs/tiny-tactics
purpose: 在桌面瀏覽器排陣並守住五回合的單人自走棋
kind: lab
mainline: complete
usable_tag: none
reviewed: 2026-12-01
source_commit: 0dab25d582dae0af1e90dd2e6aabc944d1ecef1a
---

# Tiny Tactics 成功契約

## 主線與範圍

單人五回合，三種兵種與兩條可選的固定敵陣路線。P1 包含同兵種一星三合一與花費遊戲金幣刷新商店。可選的機動戰含射程與格上尋路。兩種模式均可切換音效、暫停及逐次查看行動。每局有一件可在準備期轉交或收回的苔晶護符。部署時可偵察敵軍開場目標，每回合結算可查雙方戰報，亦可從戰役紀錄回查歷回合戰報與收支。另有獨立首戰練習，可反覆測試站位與護符的影響。

## 驗收條件

| AC | Given / When / Then | 狀態 | 證據 |
| --- | --- | --- | --- |
| AC-01 | Given 三格商店及六格備戰區，When 購買或調位，Then 購買與部署可用，拒絕原因明確且陣容、商店與金幣守恆 | passed | [購買、拒絕與交換測試](tests/rules.test.mjs)；Chrome 的金幣不足與部署檢查通過。 |
| AC-02 | Given 固定初態、seed 與操作，When 以不同畫面節奏推進戰鬥，Then 同 tick 同時結算，產生相同事件與勝敗，前後排會影響受擊 | passed | [規則測試](tests/rules.test.mjs)核對距離、同距 ID、同步全滅、超時與完整事件重播。首戰衛士 C2／斥候 A2 獲勝，對調後平手。 |
| AC-03 | Given 回合結束或生命歸零，When 結算後繼續或重開，Then 正確獎懲、復員，一般與最終回合結算均可從初始狀態再玩 | passed | [逐回合紀錄](docs/playtest/playthrough.json)記錄五回合與兩種重開入口；規則測試覆蓋首回合及第五回合歸零、回合收入與滿血復員。 |
| AC-04 | Given 正常入口與本機角色包，When 在瀏覽器試玩至整局結束並模擬素材失敗，Then 正式角色及替代棋子皆可辨認，有三階段截圖與操作紀錄 | passed | [準備](docs/playtest/prepare.png)、[戰鬥](docs/playtest/battle.png)、[結算](docs/playtest/result.png)。[首版畫面與素材驗收](https://github.com/fallrising/newclear/actions/runs/46412717363)逐一測試 GLB 與貼圖中斷。 |
| AC-05 | Given 已部署單位，When 查看開場目標與來襲敵人，Then 預覽沿用實戰距離與 ID 判定，調位後依新陣形更新。 | passed | [規則測試](tests/rules.test.mjs)用五回合各三種陣形逐 tick 對照首次陣亡前的攻擊，另測同距、無目標與備戰。 |
| AC-06 | Given 準備階段，When 選擇或取消棋子、開始戰鬥與重開，Then 棋盤與文字可辨認標記，離開預覽即清除。 | passed | [本機準備畫面](docs/playtest/formation.png)與[瀏覽器回歸](tests/browser.mjs)驗證互瞄、調位、鍵盤交換、取消、開戰清除及平面替代。 |
| AC-07 | Given 準備期擁有兩枚同兵種一星，When 成功招募第三枚，Then 恰好三合一、二星封頂並套用升級能力，非法購買維持原狀。 | passed | [規則測試](tests/rules.test.mjs)覆蓋棋盤／備戰取位、封頂、原子拒買、三兵種升級 HP／傷害、復員與其餘棋子守恆。 |
| AC-08 | Given 正常五回合商店，When 從畫面招募並使棋子升星，Then 可辨認招募預告、位置、星等與能力，次回合與重新開局狀態正確。 | passed | [第三回合的二星衛士](docs/playtest/promotion.png)與[試玩腳本](tests/browser.mjs)。依前三輪商店招募，在 C2 升為 90 生命、8 傷害，第四回合回滿，重開清除。 |
| AC-09 | Given 準備期的商店，When 玩家花 2 金刷新，Then 重抽三格，允許重複，同種子與操作可重播，拒絕不扣款，次回合免費補貨。 | passed | [規則測試](tests/rules.test.mjs)驗證補滿售出格、重複卡、跨回合重設、拒絕時狀態守恆與重播。 |
| AC-10 | Given 玩家持有兩枚一星，When 透過刷新招募第三枚，Then 成功升星、費用與餘額可見，開戰鎖定，再開局可重播。 | passed | [刷新後的商店](docs/playtest/reroll.png)及[試玩紀錄](docs/playtest/playthrough.json)。第二回合刷新後剩 3 金，招募第三名衛士後升二星、餘額 0 金。另驗雙擊只扣一次。 |
| AC-11 | Given 雙方有不同射程與佔格，When 機動戰推進，Then 依穩定規則移動、入射程才攻擊，重播一致且永久陣容保留。 | passed | [規則測試](tests/rules.test.mjs)覆蓋三種射程、繞路、封路、爭格、同 tick 擊殺與不同畫面節奏重播。衛士 C2／斥候 A2 首戰獲勝，對調落敗。 |
| AC-12 | Given 玩家在第一回合選擇機動戰，When 通過正常入口部署與開戰，Then 可看見射程、走位與交戰位置，結算後回到部署格。 | passed | [移動與交戰畫面](docs/playtest/maneuver.png)、[逐回合紀錄](docs/playtest/playthrough.json)。兩種模式均完成五回合，機動戰衛士由 C2 走至 C1，下一回合在 C2 滿血復位。 |
| AC-13 | Given 戰鬥或結算事件，When 玩家開啟音效，Then 兵種出手、受擊及勝負和局以可重現的本機聲音回饋。 | passed | [音效測試](tests/audio.test.mjs)核對七種波形、取樣率、音量與事件優先序；[兩秒首戰錄音](docs/playtest/combat.wav)取自 Chrome 真實音訊圖。 |
| AC-14 | Given 真實桌面入口，When 玩家切換聲音、換回合與重開，Then 有聲與靜音可量測，音訊不可用也能遊玩。 | passed | [Chrome 試玩紀錄](docs/playtest/playthrough.json)記錄音訊峰值、靜音與重開均無新聲源、機動戰途中靜音，以及音訊啟動失敗仍可結算。實體喇叭音量與辨識度待真人試聽。 |
| AC-15 | Given 每局一枚護符，When 配戴、轉交、升星或進入戰鬥，Then 裝備唯一且保留，加成在升星後套用，鎖定期拒絕更動。 | passed | [規則測試](tests/rules.test.mjs)驗證唯一持有者、轉交收回、鎖定、替代合成素材繼承，兩種模式均以 96 生命、9 傷害實戰。 |
| AC-16 | Given 玩家從正常入口開局，When 在備戰區或場上指派裝備，Then 標記與能力可見，復員與重開正確。 | passed | [配戴畫面](docs/playtest/gear.png)與[試玩紀錄](docs/playtest/playthrough.json)。Chrome 經選單轉交、收回與三合一，第四回合滿血復位，重開後清空。 |
| AC-17 | Given 雙方同時出手，When 回合結束，Then 個別有效輸出和敵方實際扣血守恆，機動戰保留開場格，備戰棋子不入表。 | passed | [規則測試](tests/rules.test.mjs)覆蓋同刻互殺、整數餘數分配、反轉出手順序、零 tick 空陣、二星裝備與重新計算。 |
| AC-18 | Given 一般或最終回合結算，When 玩家開啟戰報，Then 可查雙方輸出、承傷與剩餘生命，下一回合收起當前戰報，重開清除全局紀錄。 | passed | [戰報畫面](docs/playtest/recap.png)與[雙模式瀏覽器紀錄](docs/playtest/playthrough.json)。C2 衛士在經典戰承傷 25、剩 5 生命，機動戰承傷 30 後陣亡。 |
| AC-19 | Given 首輪原始商店，When 比較可負擔的單位與陣形，Then 以正式指令可重現兩個僅改一個決策就翻盤的固定練習。 | passed | [實際開局列舉](scripts/openings.mjs)與[規則測試](tests/rules.test.mjs)檢查兩種模式、購買順序、護符與空陣。兩道練習按原陣皆敗，單次交換或護符轉交後皆勝。 |
| AC-20 | Given 瀏覽器入口，When 玩家進入練習、調整後重試並返回，Then 可辨認目標和戰果，返回新戰役時資源及陣容重設。 | passed | [練習畫面](docs/playtest/drill.png)、[雙題瀏覽器結果](docs/playtest/playthrough.json)。重試能讀到上次承傷，回到戰役恢復 6 金、10 生命。 |
| AC-21 | Given 戰役結算，When 換回合或重開，Then 歷次勝負、出戰數、支出、餘額與生命只在該局保留。 | passed | [規則測試](tests/rules.test.mjs)涵蓋招募、刷新、零 tick 與重開；[戰役紀錄](docs/playtest/campaign-history.png)及 [Chrome 回歸](tests/browser.mjs)核對五列戰績。 |
| AC-22 | Given 同一首輪敵陣，When LLM 依可見介面選擇購買、部署與裝備，Then 可操作五回合，且有逐輪決策、實際戰果及重開證據。 | passed | [兩位模型的逐回合決策與點擊](docs/playtest/agent-campaigns.json)。Opus 5.5 與 Pi GPT Sol 6.2 各完成一局機動戰，分別以 5 金及 6 金、10 生命結束並重開。 |
| AC-23 | Given 同種子、模式與商店，When 切換路線並開戰，Then 預覽、交戰與戰報沿用該路線敵陣，首戰後鎖定。 | passed | [規則測試](tests/rules.test.mjs)逐關檢查敵軍開場格、戰報與鎖定；[瀏覽器回歸](tests/browser.mjs)由選單切換、核對首輪預覽及練習退出。 |
| AC-24 | Given 霜脊路線，When 兩位 LLM 玩家各自打完五回合，Then 可由實際點擊重播並核對戰役、重開與原路線相容性。 | passed | [霜脊試玩紀錄](docs/playtest/ridge-campaigns.json)包含兩位模型的逐輪點擊。Opus 五勝、10 生命；Pi 三勝一平一敗、7 生命。 |
| AC-25 | Given 敵軍開場陣形，When 查看敵棋，Then 可辨認目標、我方瞄準來源與機動戰接敵意圖，計算沿用戰鬥規則。 | passed | [規則測試](tests/rules.test.mjs)逐回合比對雙方預覽與實戰選敵，另涵蓋同距離、無目標與機動爭格。 |
| AC-26 | Given 正常與平面棋盤，When 點選敵棋、調位再偵察與開戰，Then 標記與文字正確更新並清除，LLM 可依預覽作決策。 | passed | [Chrome 回歸](tests/browser.mjs)驗證滑鼠、鍵盤、調位與平面棋盤。[兩位模型的決策與首擊](docs/playtest/enemy-preview.json)均由可見介面取得。 |
| AC-27 | Given 戰鬥進行中，When 暫停、逐次行動及繼續，Then 可查看同刻交戰，部署維持鎖定，結算與連續播放一致。 | passed | [Chrome 操作測試](tests/pause-browser.mjs)比對完整戰報與精確結算時間，暫停時可查看同刻四筆攻擊。[兩位 LLM 玩家](docs/playtest/paused-agents.json)各自讀出首批攻擊並完成結算與重開。 |
| AC-28 | Given 已結算回合，When 從戰役紀錄查看舊戰報，Then 原回合秒數、開場棋格、等級、護符與傷害資料保留至重開。 | passed | [規則測試](tests/rules.test.mjs)比對後續升星、換裝與移位前後的資料。[Chrome 回歸](tests/browser.mjs)從第五回合回看首戰，核對兩路線、鍵盤焦點與重開。[兩位玩家的試玩](docs/playtest/archived-agents.json)。 |
| AC-29 | Given 角色載入中或戰鬥中的 3D 棋盤，When WebGL context 中斷，Then 顯示平面棋盤與提示，玩家可完成同一回合、查看戰報並重開。 | passed | [Chrome 中斷測試](tests/context-loss-browser.mjs)以 WEBGL_lose_context 實際中斷模型載入、肖像繪製與交戰。0.6 秒的棋格、生命、金幣與時鐘保留，6.0 秒戰報與正常機動戰相符。[畫面](docs/playtest/context-loss.png)及[試玩收據](docs/playtest/playthrough.json)。 |
| AC-30 | Given 相同種子與後續部署，When 透過遊戲入口跑完雙路線、雙模式、兩種站位的配對開局，Then 可以重現逐回合勝負、支出、金幣與生命。 | passed | [16 局逐輪收支](docs/playtest/campaign-pairs.tsv)與[Pi 的開局選擇](docs/playtest/paired-player.json)。相同補員及種子下比較八對，以[重播程式](scripts/campaign-pairs.mjs)核對；另用正常時鐘核對 Pi 選擇的一局。[瀏覽器驗收入口](tests/browser.mjs)供本機及 CI 逐列比對戰績。 |
| AC-31 | Given 首次遊玩的玩家，When 從一般入口招募、點選或拖放、開戰及結算，Then 可循畫面提示操作、分辨三兵種、看見交手及回顧時序。 | passed | [首局操作測試](tests/first-play-browser.mjs)、[交戰畫面](docs/playtest/first-play-battle.png)與[結算](docs/playtest/first-play-result.png)。以滑鼠購買、拖放、調位、回查上一輪事件，另以窄螢幕 Chrome 觸控部署。 |
| AC-32 | Given 首次進入一般戰役，When 衛士接近射程與出手，Then 可見逐格接敵、沿目標方向近戰及命中回饋，並可選用經典規則。 | passed | [Chrome 驗收](tests/melee-browser.mjs)與[首戰實錄](docs/playtest/shield-bash.gif)。未切換規則時 0.5 秒衛士由 C2 至 C1，1.2 秒盾擊 D1。平面減少動態模式顯示靜態擊中標記。經典戰另由暫停及五回合測試覆蓋。 |

## 現況與缺口

本機桌面 Chrome 158.0.8127.88 在 headless 模式完成五回合、兩種重新開局與模型／貼圖失敗回歸。選取 C2 衛士時，實線指向 D1，D1、F2 以虛線標出來襲。交換到 A2 後來襲來源歸零。獨立 WebGL 2 建立測試通過；遊戲回歸採 SwiftShader。

[一般回合重開與完整回歸](https://github.com/fallrising/newclear/actions/runs/46413590081)已通過。首回合留一名衛士在備戰區，以空陣敗北後按「重新開局」，恢復 10 生命、6 金、三張招募卡、空備戰與準備階段。先在[單角色切片](https://github.com/fallrising/newclear/actions/runs/46411373424)驗證模型、商店肖像與棋格控制，再用桌面 Chrome 158（1366 × 900、WebGL 軟體繪圖）走完五回合。首戰花 5 金招募兩人，後續沿用同一陣容，最終 2 生命、26 金；重開時 10 生命、6 金、部署與備戰皆空。角色與貼圖從遊戲本機 HTTP 服務載入。不同裝置的效能尚待量測。現階段以 LLM agent 進行玩法試玩與策略觀察，真人體驗評估延後。

## 啟動與驗證

見 [README](README.md)。

## 可用版本

尚無 usable tag。
