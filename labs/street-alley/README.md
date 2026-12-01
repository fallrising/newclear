# 雨巷

在本目錄使用 Node 24：`npm ci`、`npm run dev`，開啟顯示的本機網址。點開始，WASD 移動，滑鼠轉向，Esc 暫停。

`npm run build` 產生靜態站點。瀏覽器驗證需 `npx playwright install --with-deps chromium`，再跑 `node smoke.mjs`、`node routes.mjs`。結果與限制見 [SUCCESS.md](SUCCESS.md)。

## M4 可失敗的一輪

先取黃色包裹再回雨棚。左巷無掃描；右巷地帶由虛構守門者看守，進入時按住空白鍵開護盾，代價是減速。失敗後點擊重開。技術驗收：`node routes.mjs`；真人觀察請勿預先解題。

真人試玩請使用 [五分鐘主持流程](PLAYTEST.md)，不要事先向試玩者展示操作攻略。

## 預覽委託：雨巷接力

在遊戲網址後加 `?contract=relay`。穿過左巷藍色供電帶，啟動終端後才會出現包裹；取回並返回綠色出口。預設網址仍是首關。`node routes.mjs --relay` 執行接力任務 Chromium 回歸。這是試玩開關，不是存取控制。

## 預覽委託：街角轉送

`?contract=dispatch`：先到後院取件，回程到左巷終端登記，再走到雨棚出口。共用任務定義 `contracts.mjs`，驗證 `node --test contracts.test.mjs`、`node routes.mjs --dispatch`。未知委託名稱回到原始取件關。

## 桌機試玩版：夜班值班室

首頁是四關大廳；勝利後可下一關或回大廳，記錄保存在本機瀏覽器。停電投遞可走左巷藍帶恢復照明，或沿右巷常亮燈牌用護盾摸黑通過。M 顯示座標與方位，環境聲預設關閉，可在暫停時啟用。

`npm ci && npm test && npm run build && npm run preview`，打開終端顯示的網址。可將 dist/ 放到靜態 HTTP 站點，不支援雙擊 file://。CI 的 rain-alley-desktop-demo artifact 是靜態包，不會自動公開部署。

`npm run verify:demo` 測正式產物；`node agent-walk.mjs` 使用 Pi/GPT-6.2 Sol（最多三次模型呼叫）逐幀選動作，加 `--patrol` 改測巡查。每步在暫存目錄寫入 PNG 和 JSON，模型推理期間模擬時間停住。需 Playwright Chromium；建議外層使用 `timeout -k 3 200 node agent-walk.mjs --patrol`。這不是通關保證。

預覽 `?contract=patrol`：右巷巡查機金色前掃時須等候、繞行或開盾，藍色回程不判失敗。固定四關大廳暫不開放此入口。

## 末班修車舖

以 Node 24 執行 `npm ci && npm run build && npm run preview`，在終端顯示的本機位址後開啟 `/spoke.html`。桌機鍵鼠，點「走進街巷」，WASD 移動、滑鼠或方向鍵轉向、E 互動、M 切換聲音、Esc 暫停。建議開聲音。重試可在結束畫面進入。正式產物的鍵盤回歸為 `npm run verify:spoke`。[設計與試玩紀錄](evidence/last-spoke.md)
