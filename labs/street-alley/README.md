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
